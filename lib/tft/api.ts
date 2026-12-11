import 'server-only';
import { cache } from 'react';
import { REGIONS, type RegionId } from '../regions';
import { riotFetch } from '../riot/client';
import { getVersion } from '../riot/ddragon';
import type { RiotAccount } from '../riot/types';
import type { RiotTftMatch, RiotTftParticipant, TftMatchPage, TftMatchSummary, TftPlayer, TftRank } from './types';

/*
 * TFT usa su propia key de Riot (RIOT_TFT_API_KEY). Cada key cifra los PUUID con su propio
 * secreto, asi que el PUUID de TFT de un jugador NO es el mismo que el de LoL: hay que
 * resolver el Riot ID de nuevo con la key de TFT.
 */

export const TFT_PAGE_SIZE = 10;
export const tftConfigured = () => Boolean(process.env.RIOT_TFT_API_KEY);

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DDRAGON = 'https://ddragon.leagueoflegends.com/cdn';

export const tftTag = (puuid: string) => `tft:${puuid}`;

const QUEUES: Record<number, string> = { 1090: 'Normal', 1100: 'Clasificatoria', 1130: 'Hyper Roll', 1160: 'Dúo dinámico' };
const RANK_QUEUES: Record<string, string> = { RANKED_TFT: 'Clasificatoria', RANKED_TFT_DOUBLE_UP: 'Dúo dinámico' };

export function getTftAccount(region: RegionId, gameName: string, tagLine: string): Promise<RiotAccount> {
	const cluster = REGIONS[region].cluster === 'sea' ? 'asia' : REGIONS[region].cluster;
	const path = `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
	return riotFetch<RiotAccount>(cluster, path, { revalidate: 24 * HOUR, game: 'tft' });
}

export async function getTftRanks(region: RegionId, puuid: string): Promise<TftRank[]> {
	const entries = await riotFetch<{ queueType: string; tier?: string; rank?: string; leaguePoints: number; wins: number; losses: number }[]>(
		REGIONS[region].platform,
		`/tft/league/v1/by-puuid/${puuid}`,
		{ revalidate: 2 * MINUTE, tags: [tftTag(puuid)], game: 'tft' },
	);
	return entries.flatMap((entry) => {
		const queue = RANK_QUEUES[entry.queueType];
		if (!queue || !entry.tier) return [];
		return [{ queue, tier: entry.tier, division: entry.rank ?? '', lp: entry.leaguePoints, wins: entry.wins, losses: entry.losses }];
	});
}

interface Asset {
	name: string;
	icon: string;
	cost?: number;
}

type AssetFile = { data: Record<string, { id: string; name: string; cost?: number; image: { full: string } }> };

async function loadAssets(version: string, file: string): Promise<Map<string, Asset>> {
	// El español de Argentina no siempre esta publicado para el ultimo parche; el de Mexico si.
	for (const locale of ['es_MX', 'en_US']) {
		const res = await fetch(`${DDRAGON}/${version}/data/${locale}/${file}.json`, { cache: 'force-cache' });
		if (!res.ok) continue;
		const json = (await res.json()) as AssetFile;
		return new Map(Object.values(json.data).map((entry) => [entry.id, { name: entry.name, icon: entry.image.full, cost: entry.cost }]));
	}
	return new Map();
}

/** Nombres e iconos de unidades, sinergias e items del set actual. */
const getTftAssets = cache(async (version: string) => {
	const [champions, traits, items] = await Promise.all([
		loadAssets(version, 'tft-champion'),
		loadAssets(version, 'tft-trait'),
		loadAssets(version, 'tft-item'),
	]);
	return { champions, traits, items };
});

type Assets = Awaited<ReturnType<typeof getTftAssets>>;

/** "DA_Olaf19" o "TFT13_Olaf" a algo legible, para cuando el dato no esta en Data Dragon. */
const fallbackName = (id: string) =>
	id
		.replace(/^[A-Za-z]+\d*_/, '')
		.replace(/\d+$/, '')
		.replace(/([a-z])([A-Z])/g, '$1 $2');

function toPlayer(p: RiotTftParticipant, assets: Assets): TftPlayer {
	return {
		puuid: p.puuid,
		name: p.riotIdGameName ?? '',
		tag: p.riotIdTagline ?? '',
		placement: p.placement,
		level: p.level,
		damage: p.total_damage_to_players,
		eliminated: p.players_eliminated,
		lastRound: p.last_round,
		traits: p.traits
			.filter((trait) => trait.style > 0)
			.sort((a, b) => b.style - a.style || b.num_units - a.num_units)
			.map((trait) => {
				const asset = assets.traits.get(trait.name);
				return { id: trait.name, name: asset?.name ?? fallbackName(trait.name), icon: asset?.icon ?? null, units: trait.num_units, style: trait.style };
			}),
		units: [...p.units]
			.map((unit) => {
				const asset = assets.champions.get(unit.character_id);
				return {
					id: unit.character_id,
					name: asset?.name ?? fallbackName(unit.character_id),
					cost: asset?.cost ?? unit.rarity + 1,
					stars: unit.tier,
					icon: asset?.icon ?? null,
					items: (unit.itemNames ?? []).map((item) => {
						const itemAsset = assets.items.get(item);
						return { name: itemAsset?.name ?? fallbackName(item), icon: itemAsset?.icon ?? null };
					}),
				};
			})
			// Las mas caras y mejoradas primero: son las que definen la composicion.
			.sort((a, b) => b.cost - a.cost || b.stars - a.stars),
	};
}

function summarize(match: RiotTftMatch, puuid: string, assets: Assets): TftMatchSummary | null {
	const { info } = match;
	const players = info.participants.map((p) => toPlayer(p, assets)).sort((a, b) => a.placement - b.placement);
	const me = players.find((p) => p.puuid === puuid);
	if (!me) return null;
	const queueId = info.queue_id ?? info.queueId ?? 0;
	return {
		id: match.metadata.match_id,
		queueId,
		queue: QUEUES[queueId] ?? 'Otro modo',
		set: info.tft_set_number ?? 0,
		endedAt: info.game_datetime,
		duration: info.game_length,
		me,
		players,
	};
}

export async function getTftMatchPage(region: RegionId, puuid: string, start = 0): Promise<TftMatchPage> {
	const cluster = REGIONS[region].cluster;
	const [ids, version] = await Promise.all([
		riotFetch<string[]>(cluster, `/tft/match/v1/matches/by-puuid/${puuid}/ids?start=${start}&count=${TFT_PAGE_SIZE}`, {
			revalidate: MINUTE,
			tags: [tftTag(puuid)],
			game: 'tft',
		}),
		getVersion(),
	]);
	const assets = await getTftAssets(version);

	// Una partida terminada no cambia nunca: se cachea para siempre.
	const results = await Promise.allSettled(
		ids.map((id) => riotFetch<RiotTftMatch>(cluster, `/tft/match/v1/matches/${id}`, { revalidate: false, game: 'tft' })),
	);
	const matches: TftMatchSummary[] = [];
	for (const result of results) {
		if (result.status !== 'fulfilled') continue;
		const summary = summarize(result.value, puuid, assets);
		if (summary) matches.push(summary);
	}
	const firstFailure = results.find((r) => r.status === 'rejected');
	if (ids.length > 0 && matches.length === 0 && firstFailure) throw firstFailure.reason;

	return { matches, nextStart: ids.length === TFT_PAGE_SIZE ? start + TFT_PAGE_SIZE : null };
}
