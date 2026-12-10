import 'server-only';
import { REGIONS, type RegionId } from '../regions';
import { riotFetch } from './client';
import { getChampionMap, getRuneMap, getSpellMap, getVersion } from './ddragon';
import { summarizeMatch } from './transform';
import type {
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

export async function getMasteries(region: RegionId, puuid: string, count = 3): Promise<MasteryInfo[]> {
	const [masteries, version] = await Promise.all([
		riotFetch<RiotMastery[]>(
			REGIONS[region].platform,
			`/lol/champion-mastery/v4/champion-masteries/by-puuid/${puuid}/top?count=${count}`,
			{ revalidate: HOUR },
		),
		getVersion(),
	]);
	const champions = await getChampionMap(version);
	return masteries.flatMap((mastery) => {
		const champion = champions.get(mastery.championId);
		if (!champion) return [];
		return [{ champion: champion.id, name: champion.name, level: mastery.championLevel, points: mastery.championPoints }];
	});
}

export async function getMatchPage(region: RegionId, puuid: string, start = 0, queue?: number): Promise<MatchPage> {
	const cluster = REGIONS[region].cluster;
	const query = new URLSearchParams({ start: String(start), count: String(MATCH_PAGE_SIZE) });
	if (queue !== undefined) query.set('queue', String(queue));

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

	return { matches, nextStart: ids.length === MATCH_PAGE_SIZE ? start + MATCH_PAGE_SIZE : null };
}

export interface PlayerOverview {
	summoner: RiotSummoner;
	/** null si la consulta de rango fallo (distinto de "sin clasificar"). */
	ranks: { solo: RankInfo | null; flex: RankInfo | null } | null;
	masteries: MasteryInfo[];
}

/** Perfil, rango y maestrias en paralelo. Solo el perfil es obligatorio. */
export async function getOverview(region: RegionId, puuid: string): Promise<PlayerOverview> {
	const [summoner, ranks, masteries] = await Promise.all([
		getSummoner(region, puuid),
		getRanks(region, puuid).catch(() => null),
		getMasteries(region, puuid).catch(() => []),
	]);
	return { summoner, ranks, masteries };
}
