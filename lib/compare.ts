import type { MatchSummary, RankInfo } from './riot/types';

/* Comparador: resume la muestra de partidas de cada jugador en numeros que se pueden enfrentar. */

export interface RecentChampion {
	champion: string;
	games: number;
	wins: number;
}

export interface RecentStats {
	games: number;
	wins: number;
	kills: number;
	deaths: number;
	assists: number;
	kda: number;
	/** Participacion en kills, 0 a 1. */
	kp: number;
	csMin: number;
	damageMin: number;
	goldMin: number;
	visionMin: number;
	/** Nota media de 1 a 99 (50 es el promedio del lobby). */
	score: number;
	champions: RecentChampion[];
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

/** Promedios del jugador en la muestra, sin contar remakes. Devuelve null si no hay partidas. */
export function summarizeRecent(matches: MatchSummary[]): RecentStats | null {
	const played = matches.filter((m) => !m.remake);
	if (played.length === 0) return null;

	const minutes = played.reduce((total, m) => total + m.duration / 60, 0) || 1;
	const sum = (pick: (m: MatchSummary) => number) => played.reduce((total, m) => total + pick(m), 0);
	const kills = sum((m) => m.me.kills);
	const deaths = sum((m) => m.me.deaths);
	const assists = sum((m) => m.me.assists);

	const byChampion = new Map<string, RecentChampion>();
	for (const m of played) {
		const entry = byChampion.get(m.me.champion) ?? { champion: m.me.champion, games: 0, wins: 0 };
		entry.games++;
		if (m.me.win) entry.wins++;
		byChampion.set(m.me.champion, entry);
	}

	return {
		games: played.length,
		wins: played.filter((m) => m.me.win).length,
		kills: kills / played.length,
		deaths: deaths / played.length,
		assists: assists / played.length,
		kda: (kills + assists) / Math.max(1, deaths),
		kp: mean(played.map((m) => m.me.kp)),
		// Por minuto sobre el total jugado, para que las partidas largas no pesen igual que las cortas.
		csMin: sum((m) => m.me.cs) / minutes,
		damageMin: sum((m) => m.me.damage) / minutes,
		goldMin: sum((m) => m.me.gold) / minutes,
		visionMin: sum((m) => m.me.vision) / minutes,
		score: mean(played.map((m) => m.me.score)),
		champions: [...byChampion.values()].sort((a, b) => b.games - a.games || b.wins - a.wins).slice(0, 4),
	};
}

const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIVISIONS = ['IV', 'III', 'II', 'I'];

/** Rango como un solo numero para poder ordenarlo. Sin rango vale -1. */
export function rankValue(rank: Pick<RankInfo, 'tier' | 'division' | 'lp'> | null): number {
	if (!rank) return -1;
	const tier = TIERS.indexOf(rank.tier);
	if (tier < 0) return -1;
	// De Maestro para arriba no hay divisiones: solo cuentan los LP.
	if (tier >= TIERS.indexOf('MASTER')) return TIERS.indexOf('MASTER') * 400 + rank.lp;
	return tier * 400 + Math.max(0, DIVISIONS.indexOf(rank.division)) * 100 + rank.lp;
}

export interface SharedGames {
	games: number;
	/** Partidas en el mismo equipo y cuantas ganaron. */
	together: number;
	togetherWins: number;
	/** Partidas enfrentados y cuantas gano el primer jugador. */
	against: number;
	againstWins: number;
}

/** Partidas de la muestra del primer jugador en las que tambien estuvo el segundo. */
export function sharedGames(matches: MatchSummary[], otherPuuid: string): SharedGames {
	const shared: SharedGames = { games: 0, together: 0, togetherWins: 0, against: 0, againstWins: 0 };
	for (const m of matches) {
		if (m.remake) continue;
		const other = m.players.find((p) => p.puuid === otherPuuid);
		if (!other) continue;
		shared.games++;
		if (other.teamId === m.me.teamId) {
			shared.together++;
			if (m.me.win) shared.togetherWins++;
		} else {
			shared.against++;
			if (m.me.win) shared.againstWins++;
		}
	}
	return shared;
}

/** Escalon del rango sin contar los LP (tier y division), para detectar ascensos y descensos. */
export function divisionStep(rank: Pick<RankInfo, 'tier' | 'division'>): number {
	const tier = TIERS.indexOf(rank.tier);
	// De Maestro para arriba cada tier es un solo escalon.
	if (tier >= TIERS.indexOf('MASTER')) return tier * 4;
	return tier * 4 + Math.max(0, DIVISIONS.indexOf(rank.division));
}
