import type { MatchSummary } from './riot/types';

/* Companeros frecuentes: con quien juega el jugador y como le va con cada uno. */

export interface Duo {
	puuid: string;
	/** Riot ID mas reciente con el que se lo vio. */
	name: string;
	tag: string;
	games: number;
	wins: number;
	/** Suma del jugador del perfil en las partidas compartidas, para su KDA con este companero. */
	kills: number;
	deaths: number;
	assists: number;
	/** Fin de la ultima partida juntos. */
	lastPlayed: number;
	/** Campeones que mas uso el companero en esas partidas. */
	champions: string[];
	/** Campeones que mas uso el jugador del perfil en esas partidas. */
	myChampions: string[];
}

export interface DuoRecord {
	games: number;
	wins: number;
}

export interface DuoReport {
	/** Partidas revisadas, sin remakes. */
	games: number;
	duos: Duo[];
	/** Partidas con al menos un companero frecuente y partidas sin ninguno. */
	accompanied: DuoRecord;
	alone: DuoRecord;
}

/** Desde cuantas partidas juntos alguien cuenta como companero frecuente. */
export const DUO_MIN_GAMES = 2;

const top = (counts: Map<string, number>, limit: number) =>
	[...counts.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, limit)
		.map(([champion]) => champion);

const bump = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);

export function findDuos(matches: MatchSummary[]): DuoReport {
	// De la mas nueva a la mas vieja: el primer nombre que aparece de cada uno es el actual.
	const played = matches.filter((m) => !m.remake).sort((a, b) => b.endedAt - a.endedAt);
	const byMate = new Map<string, Duo & { theirs: Map<string, number>; mine: Map<string, number> }>();

	for (const m of played) {
		for (const p of m.players) {
			if (p.teamId !== m.me.teamId || p.puuid === m.me.puuid || !p.name) continue;
			let mate = byMate.get(p.puuid);
			if (!mate) {
				mate = {
					puuid: p.puuid,
					name: p.name,
					tag: p.tag,
					games: 0,
					wins: 0,
					kills: 0,
					deaths: 0,
					assists: 0,
					lastPlayed: m.endedAt,
					champions: [],
					myChampions: [],
					theirs: new Map(),
					mine: new Map(),
				};
				byMate.set(p.puuid, mate);
			}
			mate.games++;
			if (m.me.win) mate.wins++;
			mate.kills += m.me.kills;
			mate.deaths += m.me.deaths;
			mate.assists += m.me.assists;
			bump(mate.theirs, p.champion);
			bump(mate.mine, m.me.champion);
		}
	}

	const frequent = [...byMate.values()].filter((mate) => mate.games >= DUO_MIN_GAMES);
	const frequentIds = new Set(frequent.map((mate) => mate.puuid));

	const accompanied: DuoRecord = { games: 0, wins: 0 };
	const alone: DuoRecord = { games: 0, wins: 0 };
	for (const m of played) {
		const withMate = m.players.some((p) => p.teamId === m.me.teamId && frequentIds.has(p.puuid));
		const record = withMate ? accompanied : alone;
		record.games++;
		if (m.me.win) record.wins++;
	}

	return {
		games: played.length,
		duos: frequent
			.sort((a, b) => b.games - a.games || b.wins - a.wins || b.lastPlayed - a.lastPlayed)
			.map(({ theirs, mine, ...mate }) => ({ ...mate, champions: top(theirs, 3), myChampions: top(mine, 3) })),
		accompanied,
		alone,
	};
}
