import 'server-only';
import { REGIONS, type RegionId } from '../regions';
import { riotFetch } from './client';
import { getChampionMap, getChampionSpells, getRuneMap, getSpellMap, getVersion } from './ddragon';
import { summarizeMatch } from './transform';
import { queueName } from '../queues';
import type {
	BuildInfo,
	LiveDetail,
	LiveGame,
	LivePlayer,
	MasteryInfo,
	MatchPage,
	MatchSummary,
	RankInfo,
	RiotAccount,
	RiotLeagueEntry,
	RiotMastery,
	RiotMatch,
	RiotSummoner,
} from './types';

export const MATCH_PAGE_SIZE = 10;

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** Tag de cache de todo lo "vivo" de un jugador. El boton de actualizar lo invalida. */
export const playerTag = (puuid: string) => `player:${puuid}`;

export function getAccount(region: RegionId, gameName: string, tagLine: string): Promise<RiotAccount> {
	// account-v1 no existe en el cluster "sea"; cualquier otro cluster resuelve cualquier Riot ID.
	const cluster = REGIONS[region].cluster === 'sea' ? 'asia' : REGIONS[region].cluster;
	const path = `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
	return riotFetch<RiotAccount>(cluster, path, { revalidate: 24 * HOUR });
}

export function getSummoner(region: RegionId, puuid: string): Promise<RiotSummoner> {
	return riotFetch<RiotSummoner>(REGIONS[region].platform, `/lol/summoner/v4/summoners/by-puuid/${puuid}`, {
		revalidate: 2 * MINUTE,
		tags: [playerTag(puuid)],
	});
}

export async function getRanks(region: RegionId, puuid: string): Promise<{ solo: RankInfo | null; flex: RankInfo | null }> {
	const entries = await riotFetch<RiotLeagueEntry[]>(
		REGIONS[region].platform,
		`/lol/league/v4/entries/by-puuid/${puuid}`,
		{ revalidate: 2 * MINUTE, tags: [playerTag(puuid)] },
	);
	const pick = (queueType: string): RankInfo | null => {
		const entry = entries.find((e) => e.queueType === queueType);
		if (!entry) return null;
		return {
			tier: entry.tier,
			division: entry.rank,
			lp: entry.leaguePoints,
			wins: entry.wins,
			losses: entry.losses,
			hotStreak: entry.hotStreak,
		};
	};
	return { solo: pick('RANKED_SOLO_5x5'), flex: pick('RANKED_FLEX_SR') };
}

export async function getMasteries(region: RegionId, puuid: string, count = 5): Promise<MasteryInfo[]> {
	const [masteries, version] = await Promise.all([
		riotFetch<RiotMastery[]>(
			REGIONS[region].platform,
			`/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}/top?count=${count}`,
			{ revalidate: HOUR },
		),
		getVersion(),
	]);
	return toMasteryInfo(masteries, version);
}

async function toMasteryInfo(masteries: RiotMastery[], version: string): Promise<MasteryInfo[]> {
	const champions = await getChampionMap(version);
	return masteries.flatMap((mastery) => {
		const champion = champions.get(mastery.championId);
		if (!champion) return [];
		return [
			{
				champion: champion.id,
				name: champion.name,
				level: mastery.championLevel,
				points: mastery.championPoints,
				lastPlayed: mastery.lastPlayTime,
				title: champion.title,
			},
		];
	});
}

/** Maestria de todos los campeones del jugador, de mayor a menor. */
export async function getAllMasteries(region: RegionId, puuid: string): Promise<MasteryInfo[]> {
	const [masteries, version] = await Promise.all([
		riotFetch<RiotMastery[]>(REGIONS[region].platform, `/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}`, {
			revalidate: HOUR,
		}),
		getVersion(),
	]);
	return toMasteryInfo(masteries, version);
}

interface MatchPageOptions {
	count?: number;
	/** Filtro de tipo de la API de Riot. */
	type?: 'ranked' | 'normal';
}

export async function getMatchPage(
	region: RegionId,
	puuid: string,
	start = 0,
	queue?: number,
	{ count = MATCH_PAGE_SIZE, type }: MatchPageOptions = {},
): Promise<MatchPage> {
	const cluster = REGIONS[region].cluster;
	const query = new URLSearchParams({ start: String(start), count: String(count) });
	if (queue !== undefined) query.set('queue', String(queue));
	if (type) query.set('type', type);

	const [ids, version] = await Promise.all([
		riotFetch<string[]>(cluster, `/lol/match/v5/matches/by-puuid/${puuid}/ids?${query}`, {
			revalidate: MINUTE,
			tags: [playerTag(puuid)],
		}),
		getVersion(),
	]);
	const [spells, runes] = await Promise.all([getSpellMap(version), getRuneMap(version)]);

	// Una partida terminada no cambia nunca: se cachea para siempre.
	const results = await Promise.allSettled(
		ids.map((id) => riotFetch<RiotMatch>(cluster, `/lol/match/v5/matches/${id}`, { revalidate: false })),
	);
	const matches: MatchSummary[] = [];
	for (const result of results) {
		if (result.status !== 'fulfilled') continue;
		const summary = summarizeMatch(result.value, puuid, { spells, runes });
		if (summary) matches.push(summary);
	}

	// Si pedimos partidas y fallaron todas, es un error real (rate limit, key), no una lista vacia.
	const firstFailure = results.find((r) => r.status === 'rejected');
	if (ids.length > 0 && matches.length === 0 && firstFailure) throw firstFailure.reason;

	return { matches, nextStart: ids.length === count ? start + count : null };
}

export interface PlayerOverview {
	summoner: RiotSummoner;
	live: LiveGame | null;
	/** null si la consulta de rango fallo (distinto de "sin clasificar"). */
	ranks: { solo: RankInfo | null; flex: RankInfo | null } | null;
	masteries: MasteryInfo[];
}

/** Perfil, rango y maestrias en paralelo. Solo el perfil es obligatorio. */
export async function getOverview(region: RegionId, puuid: string): Promise<PlayerOverview> {
	const [summoner, live, ranks, masteries] = await Promise.all([
		getSummoner(region, puuid),
		getLiveGame(region, puuid),
		getRanks(region, puuid).catch(() => null),
		getMasteries(region, puuid).catch(() => []),
	]);
	return { summoner, live, ranks, masteries };
}

interface RiotActiveGame {
	gameQueueConfigId: number;
	gameMode: string;
	gameStartTime: number;
	participants: {
		puuid: string | null;
		championId: number;
		teamId: number;
		riotId?: string;
		spell1Id: number;
		spell2Id: number;
		perks?: { perkIds: number[] };
	}[];
}

/** Partida en curso del jugador, o null si no esta jugando (o si la key no tiene acceso a spectator). */
export async function getLiveGame(region: RegionId, puuid: string): Promise<LiveGame | null> {
	try {
		const [game, version] = await Promise.all([
			riotFetch<RiotActiveGame>(REGIONS[region].platform, `/lol/spectator/v5/active-games/by-summoner/${puuid}`, {
				revalidate: MINUTE,
				tags: [playerTag(puuid)],
			}),
			getVersion(),
		]);
		const champions = await getChampionMap(version);
		const self = game.participants.find((p) => p.puuid === puuid);
		return {
			champion: (self && champions.get(self.championId)?.id) || '',
			queue: queueName(game.gameQueueConfigId, game.gameMode),
			startedAt: game.gameStartTime,
		};
	} catch {
		return null;
	}
}

interface RiotTimeline {
	info: {
		participants: { participantId: number; puuid: string }[];
		frames: {
			events: {
				type: string;
				timestamp: number;
				participantId?: number;
				itemId?: number;
				beforeId?: number;
				skillSlot?: number;
				levelUpType?: string;
			}[];
		}[];
	};
}

/** Compras por minuto y orden de habilidades de un jugador, sacados de la linea de tiempo de la partida. */
export async function getBuild(region: RegionId, matchId: string, puuid: string, champion: string): Promise<BuildInfo> {
	const [timeline, version] = await Promise.all([
		// La linea de tiempo de una partida terminada tampoco cambia.
		riotFetch<RiotTimeline>(REGIONS[region].cluster, `/lol/match/v5/matches/${matchId}/timeline`, { revalidate: false }),
		getVersion(),
	]);
	const participantId = timeline.info.participants.find((p) => p.puuid === puuid)?.participantId;
	const bought: { minute: number; item: number }[] = [];
	const skills: number[] = [];

	for (const frame of timeline.info.frames) {
		for (const event of frame.events) {
			if (event.participantId !== participantId) continue;
			if (event.type === 'ITEM_PURCHASED' && event.itemId) {
				bought.push({ minute: Math.floor(event.timestamp / 60_000), item: event.itemId });
			} else if (event.type === 'ITEM_UNDO' && event.beforeId) {
				// Deshacer una compra: se quita la ultima compra de ese objeto.
				const index = bought.findLastIndex((purchase) => purchase.item === event.beforeId);
				if (index >= 0) bought.splice(index, 1);
			} else if (event.type === 'SKILL_LEVEL_UP' && event.skillSlot && event.levelUpType === 'NORMAL') {
				skills.push(event.skillSlot);
			}
		}
	}

	const purchases: BuildInfo['purchases'] = [];
	for (const { minute, item } of bought) {
		const last = purchases.at(-1);
		if (last && last.minute === minute) last.items.push(item);
		else purchases.push({ minute, items: [item] });
	}

	const spells = await getChampionSpells(version, champion).catch(() => []);
	return { purchases, skills, spells };
}

// Igual que la actividad: los detalles de esas partidas ya suelen estar cacheados.
export const CHAMPION_SAMPLE = 40;

/**
 * Partidas recientes del jugador con un campeon. Riot no deja filtrar el historial por campeon,
 * asi que se filtra la muestra amplia de partidas recientes.
 */
export async function getChampionMatches(
	region: RegionId,
	puuid: string,
	champion: string,
): Promise<{ matches: MatchSummary[]; sample: number }> {
	const all = await getRecentSample(region, puuid);
	const wanted = champion.toLowerCase();
	return { matches: all.filter((m) => m.me.champion.toLowerCase() === wanted), sample: all.length };
}

/**
 * Muestra amplia de partidas recientes, de la mas nueva a la mas vieja: las ultimas de todas las colas
 * mas las clasificatorias del analisis (si juega mucho ARAM o normales, las ultimas 40 casi no las incluyen).
 */
export async function getRecentSample(region: RegionId, puuid: string): Promise<MatchSummary[]> {
	const [recent, ranked] = await Promise.all([
		getMatchPage(region, puuid, 0, undefined, { count: CHAMPION_SAMPLE }),
		getMatchPage(region, puuid, 0, undefined, { count: ANALYSIS_SAMPLE, type: 'ranked' }).catch(() => null),
	]);
	const byId = new Map([...recent.matches, ...(ranked?.matches ?? [])].map((m) => [m.id, m]));
	return [...byId.values()].sort((a, b) => b.endedAt - a.endedAt);
}

const ANALYSIS_SAMPLE = 20;

/**
 * Muestra para el analisis del jugador. Prefiere clasificatorias; si hay pocas completa con normales,
 * y si aun asi no alcanza usa lo ultimo que haya jugado.
 */
export async function getAnalysisMatches(
	region: RegionId,
	puuid: string,
): Promise<{ matches: MatchSummary[]; basis: 'ranked' | 'mixed' | 'all' }> {
	const ranked = await getMatchPage(region, puuid, 0, undefined, { count: ANALYSIS_SAMPLE, type: 'ranked' });
	if (ranked.matches.length >= 10) return { matches: ranked.matches, basis: 'ranked' };

	const missing = ANALYSIS_SAMPLE - ranked.matches.length;
	const normal = await getMatchPage(region, puuid, 0, undefined, { count: missing, type: 'normal' }).catch(() => null);
	const mixed = [...ranked.matches, ...(normal?.matches ?? [])].sort((a, b) => b.endedAt - a.endedAt);
	if (mixed.length >= 5) return { matches: mixed, basis: ranked.matches.length === mixed.length ? 'ranked' : 'mixed' };

	const any = await getMatchPage(region, puuid, 0, undefined, { count: ANALYSIS_SAMPLE });
	return { matches: any.matches, basis: 'all' };
}

/** Partida en curso con los diez jugadores y su rango de Solo/Duo. */
export async function getLiveDetail(region: RegionId, puuid: string): Promise<LiveDetail | null> {
	let game: RiotActiveGame;
	try {
		game = await riotFetch<RiotActiveGame>(REGIONS[region].platform, `/lol/spectator/v5/active-games/by-summoner/${puuid}`, {
			revalidate: MINUTE,
			tags: [playerTag(puuid)],
		});
	} catch {
		return null;
	}
	const version = await getVersion();
	const [champions, spells, runes] = await Promise.all([getChampionMap(version), getSpellMap(version), getRuneMap(version)]);

	const players = await Promise.all(
		game.participants.map(async (p): Promise<LivePlayer> => {
			const [name = '', tag = ''] = (p.riotId ?? '').split('#');
			const champion = champions.get(p.championId);
			const keystoneId = p.perks?.perkIds[0];
			const ranks = p.puuid ? await getRanks(region, p.puuid).catch(() => null) : null;
			return {
				puuid: p.puuid,
				name,
				tag,
				champion: champion?.id ?? '',
				championName: champion?.name ?? '',
				teamId: p.teamId,
				spells: [spells.get(p.spell1Id) ?? null, spells.get(p.spell2Id) ?? null],
				keystone: (keystoneId !== undefined && runes.get(keystoneId)) || null,
				rank: ranks?.solo ?? null,
			};
		}),
	);
	return { queue: queueName(game.gameQueueConfigId, game.gameMode), startedAt: game.gameStartTime, players };
}

const ACTIVITY_DAYS = 84;
const ACTIVITY_MATCHES = 40;
// Misma zona horaria fija que el historial, para que los dias coincidan.
const ACTIVITY_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });

export interface ActivityDay {
	wins: number;
	losses: number;
}

/**
 * Actividad de las ultimas 12 semanas, por dia (clave YYYY-MM-DD). Riot no devuelve fechas en la
 * lista de partidas, asi que hay que pedir el detalle de cada una: se limita a las ultimas 40 para
 * cuidar el rate limit. Los detalles quedan cacheados para siempre, asi que el costo se paga una vez.
 */
export async function getActivity(region: RegionId, puuid: string): Promise<{ days: Record<string, ActivityDay>; matches: number }> {
	const cluster = REGIONS[region].cluster;
	const since = Math.floor((Date.now() - ACTIVITY_DAYS * 24 * HOUR * 1000) / 1000);
	// La ventana se redondea a la hora para que la URL (y su cache) no cambie en cada pedido.
	const startTime = since - (since % HOUR);
	const ids = await riotFetch<string[]>(
		cluster,
		`/lol/match/v5/matches/by-puuid/${puuid}/ids?startTime=${startTime}&start=0&count=${ACTIVITY_MATCHES}`,
		{ revalidate: 10 * MINUTE, tags: [playerTag(puuid)] },
	);
	const results = await Promise.allSettled(
		ids.map((id) => riotFetch<RiotMatch>(cluster, `/lol/match/v5/matches/${id}`, { revalidate: false })),
	);

	const days: Record<string, ActivityDay> = {};
	let matches = 0;
	for (const result of results) {
		if (result.status !== 'fulfilled') continue;
		const { info } = result.value;
		const self = info.participants.find((p) => p.puuid === puuid);
		if (!self || self.gameEndedInEarlySurrender) continue;
		const key = ACTIVITY_DAY.format(info.gameEndTimestamp ?? info.gameCreation + info.gameDuration * 1000);
		const day = (days[key] ??= { wins: 0, losses: 0 });
		if (self.win) day.wins++;
		else day.losses++;
		matches++;
	}
	return { days, matches };
}
