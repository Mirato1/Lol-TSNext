import 'server-only';
import { REGIONS, REGION_IDS, type RegionId } from './regions';
import type { RankInfo } from './riot/types';

/*
 * Conexion con niki-bot, el bot de Discord que sigue jugadores y guarda su LP.
 * Todo es opcional: sin NIKI_BOT_URL y NIKI_INTERNAL_SECRET estas funciones devuelven
 * null y la interfaz simplemente no muestra lo que depende del bot.
 */

/** Tag de cache de la lista de seguidos; se invalida al agregar un jugador. */
export const WATCHED_TAG = 'bot:watched';

export const botConfigured = () => Boolean(process.env.NIKI_BOT_URL && process.env.NIKI_INTERNAL_SECRET);

/** Pedido autenticado a un endpoint /internal del bot. Devuelve null si el bot no esta configurado. */
export async function botFetch(path: string, init: RequestInit & { next?: NextFetchRequestConfig } = {}): Promise<Response | null> {
	const base = process.env.NIKI_BOT_URL;
	const secret = process.env.NIKI_INTERNAL_SECRET;
	if (!base || !secret) return null;
	// Tolera que la variable venga sin esquema (ej. "mi-bot.up.railway.app").
	const origin = (/^https?:\/\//.test(base) ? base : `https://${base}`).replace(/\/$/, '');
	return fetch(`${origin}${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${secret}` } });
}

export interface WatchedRank extends Pick<RankInfo, 'tier' | 'division' | 'lp'> {
	/** LP ganado o perdido en los ultimos 7 dias. */
	weekDelta: number;
}

export interface WatchedPlayer {
	puuid: string;
	gameName: string;
	tagLine: string;
	/** null si el bot guarda una plataforma que este sitio no conoce. */
	region: RegionId | null;
	solo: WatchedRank | null;
	flex: WatchedRank | null;
	/** Rango de TFT; null si no se sigue en TFT o si el bot todavia no lo informa. */
	tft: WatchedRank | null;
}

interface BotRank {
	tier: string;
	rank: string;
	lp: number;
	lp_delta_7d: number;
}

interface BotWatched {
	game_name: string;
	puuid: string;
	region: string;
	solo: BotRank | null;
	flex: BotRank | null;
	tft?: BotRank | null;
}

const toRank = (rank: BotRank | null): WatchedRank | null =>
	rank && rank.tier && rank.tier.toLowerCase() !== 'unranked'
		? { tier: rank.tier.toUpperCase(), division: rank.rank, lp: rank.lp, weekDelta: rank.lp_delta_7d }
		: null;

/** Jugadores de LoL que sigue el bot, con su rango. Un solo pedido al bot y ninguno a Riot. */
export async function getWatched(): Promise<WatchedPlayer[] | null> {
	try {
		const res = await botFetch('/internal/watched', { next: { revalidate: 120, tags: [WATCHED_TAG] } });
		if (!res?.ok) return null;
		const body = (await res.json()) as { players?: BotWatched[] };
		return (body.players ?? []).map((player) => {
			const [gameName = player.game_name, tagLine = ''] = player.game_name.split('#');
			return {
				puuid: player.puuid,
				gameName,
				tagLine,
				// El bot guarda la plataforma de Riot ("la2"); aca se usa el id corto ("las").
				region: REGION_IDS.find((id) => REGIONS[id].platform === player.region.toLowerCase()) ?? null,
				solo: toRank(player.solo),
				flex: toRank(player.flex),
				tft: toRank(player.tft ?? null),
			};
		});
	} catch {
		return null;
	}
}

/** Le pide al bot que empiece a seguir a un jugador. Devuelve un mensaje de error para mostrar, o null si salio bien. */
export async function watchPlayer(region: RegionId, gameName: string, tagLine: string): Promise<string | null> {
	try {
		const res = await botFetch('/internal/watch', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ gameName, tagLine, region: REGIONS[region].label }),
			cache: 'no-store',
		});
		if (!res) return 'El bot no está configurado en este sitio.';
		if (res.ok) return null;
		const body = (await res.json().catch(() => ({}))) as { error?: string };
		if (body.error === 'not_configured') return 'Al bot le falta configurar el servidor y el canal de Discord.';
		if (body.error === 'riot_id_not_found') return 'El bot no encontró ese Riot ID.';
		if (res.status === 404) return 'El bot todavía no tiene esta función. Hay que actualizarlo.';
		return 'El bot no pudo agregar al jugador.';
	} catch {
		return 'No se pudo conectar con el bot.';
	}
}
