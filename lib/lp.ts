import 'server-only';

/*
 * Historial de LP. Riot solo entrega el LP actual, asi que la serie sale de niki-bot,
 * que guarda una foto del rango cada vez que cambia (tabla lp_history) y la expone en
 * GET /internal/lp-history. Solo hay datos de las cuentas que el bot sigue.
 * Sin NIKI_BOT_URL y NIKI_INTERNAL_SECRET todo esto devuelve null y la UI no lo muestra.
 */

export type LpQueue = 'RANKED_SOLO_5x5' | 'RANKED_FLEX_SR';

export interface LpPoint {
	/** Momento del registro, en milisegundos. */
	at: number;
	tier: string;
	division: string;
	lp: number;
	/** LP en una escala continua (suma tiers y divisiones); sirve para restar. */
	total: number;
}

interface BotPoint {
	tier: string;
	rank: string;
	lp: number;
	total_lp: number;
	recorded_at: string;
}

export async function getLpSeries(puuid: string, queue: LpQueue): Promise<LpPoint[] | null> {
	const base = process.env.NIKI_BOT_URL;
	const secret = process.env.NIKI_INTERNAL_SECRET;
	if (!base || !secret) return null;

	try {
		// Tolera que la variable venga sin esquema (ej. "mi-bot.up.railway.app").
		const origin = /^https?:\/\//.test(base) ? base : `https://${base}`;
		const url = `${origin.replace(/\/$/, '')}/internal/lp-history?puuid=${encodeURIComponent(puuid)}&queue=${queue}`;
		const res = await fetch(url, {
			headers: { Authorization: `Bearer ${secret}` },
			next: { revalidate: 120, tags: [`player:${puuid}`] },
		});
		if (!res.ok) return null;
		const body = (await res.json()) as { points?: BotPoint[] };
		return (body.points ?? [])
			.map((point) => ({
				// SQLite guarda "YYYY-MM-DD HH:MM:SS" en UTC.
				at: Date.parse(`${point.recorded_at.replace(' ', 'T')}Z`),
				tier: point.tier,
				division: point.rank,
				lp: point.lp,
				total: point.total_lp,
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
