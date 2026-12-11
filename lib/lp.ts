import 'server-only';
import { botFetch } from './bot';
import type { MatchSummary } from './riot/types';

/*
 * Historial de LP. Riot solo entrega el LP actual, asi que la serie sale de niki-bot,
 * que guarda una foto del rango cada vez que cambia (tabla lp_history) y la expone en
 * GET /internal/lp-history. Solo hay datos de las cuentas que el bot sigue.
 */

export type LpQueue = 'RANKED_SOLO_5x5' | 'RANKED_FLEX_SR' | 'RANKED_TFT';

export interface LpPoint {
	/** Momento del registro, en milisegundos. */
	at: number;
	tier: string;
	division: string;
	lp: number;
	/** LP en una escala continua (suma tiers y divisiones); sirve para restar. */
	total: number;
	/** Record acumulado de la temporada en ese momento; null en registros viejos. */
	wins: number | null;
	losses: number | null;
}

interface BotPoint {
	tier: string;
	rank: string;
	lp: number;
	total_lp: number;
	wins?: number | null;
	losses?: number | null;
	recorded_at: string;
}

export async function getLpSeries(puuid: string, queue: LpQueue): Promise<LpPoint[] | null> {
	try {
		const res = await botFetch(`/internal/lp-history?puuid=${encodeURIComponent(puuid)}&queue=${queue}`, {
			next: { revalidate: 120, tags: [`player:${puuid}`] },
		});
		if (!res?.ok) return null;
		const body = (await res.json()) as { points?: BotPoint[] };
		return (body.points ?? [])
			.map((point) => ({
				// SQLite guarda "YYYY-MM-DD HH:MM:SS" en UTC.
				at: Date.parse(`${point.recorded_at.replace(' ', 'T')}Z`),
				tier: point.tier,
				division: point.rank,
				lp: point.lp,
				total: point.total_lp,
				wins: point.wins ?? null,
				losses: point.losses ?? null,
			}))
			.filter((point) => Number.isFinite(point.at));
	} catch {
		return null;
	}
}

// Misma zona horaria fija que usa el historial para agrupar por dia.
const DAY_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });

/** LP ganado o perdido por dia: ultimo registro del dia menos el ultimo anterior a ese dia. */
export function lpByDay(series: LpPoint[]): Record<string, number> {
	const result: Record<string, number> = {};
	let previous: LpPoint | undefined;
	let dayStart: number | undefined;
	let currentKey: string | undefined;
	for (const point of series) {
		const key = DAY_KEY.format(point.at);
		if (key !== currentKey) {
			currentKey = key;
			dayStart = previous?.total;
		}
		if (dayStart !== undefined) result[key] = point.total - dayStart;
		previous = point;
	}
	return result;
}

const QUEUE_OF: Record<number, LpQueue> = { 420: 'RANKED_SOLO_5x5', 440: 'RANKED_FLEX_SR' };
// El bot revisa el rango cada pocos minutos: el registro de una partida aparece poco despues de que termina.
const SLACK = 60_000;
const WINDOW = 25 * 60_000;

/**
 * Completa `lp` en las partidas clasificatorias: la diferencia entre el ultimo registro de LP
 * anterior al final de la partida y el primero que aparece despues, si llega dentro de la ventana.
 * Sin un registro claro no se asigna nada: es preferible no mostrar a mostrar un numero dudoso.
 */
export async function attachLp(matches: MatchSummary[], puuid: string): Promise<void> {
	const queues = [...new Set(matches.map((m) => QUEUE_OF[m.queueId]).filter((q): q is LpQueue => q !== undefined))];
	if (queues.length === 0) return;
	const series = new Map(await Promise.all(queues.map(async (queue) => [queue, await getLpSeries(puuid, queue)] as const)));

	for (const match of matches) {
		const queue = QUEUE_OF[match.queueId];
		const points = queue && series.get(queue);
		if (!points || match.remake) continue;
		const before = points.findLast((point) => point.at <= match.endedAt + SLACK);
		const after = points.find((point) => point.at > match.endedAt + SLACK && point.at <= match.endedAt + WINDOW);
		if (before && after) match.lp = after.total - before.total;
	}
}

/**
 * Victorias y derrotas clasificatorias por dia, deducidas de como cambia el record acumulado entre
 * dos registros seguidos. No le cuesta nada a Riot y cubre todo lo que el bot tenga guardado.
 */
export function rankedByDay(seriesList: LpPoint[][]): Record<string, { wins: number; losses: number }> {
	const days: Record<string, { wins: number; losses: number }> = {};
	for (const series of seriesList) {
		let previous: LpPoint | undefined;
		for (const point of series) {
			if (previous && previous.wins !== null && previous.losses !== null && point.wins !== null && point.losses !== null) {
				const wins = point.wins - previous.wins;
				const losses = point.losses - previous.losses;
				// Un salto negativo o enorme es un cambio de temporada o un hueco del seguimiento, no un dia de juego.
				if (wins >= 0 && losses >= 0 && wins + losses > 0 && wins + losses <= 30) {
					const day = (days[DAY_KEY.format(point.at)] ??= { wins: 0, losses: 0 });
					day.wins += wins;
					day.losses += losses;
				}
			}
			previous = point;
		}
	}
	return days;
}
