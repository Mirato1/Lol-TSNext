import { queueName } from '../queues';
import type { MatchSummary, PlayerLine, RiotMatch, RiotParticipant, TeamLine } from './types';

interface Lookups {
	spells: Map<number, string>;
	runes: Map<number, string>;
}

/** La API devuelve "FiddleSticks" pero el asset de Data Dragon es "Fiddlesticks". */
const championAssetId = (name: string) => (name === 'FiddleSticks' ? 'Fiddlesticks' : name);

function toPlayerLine(p: RiotParticipant, teamKills: number, { spells, runes }: Lookups): PlayerLine {
	const primary = p.perks?.styles.find((style) => style.description === 'primaryStyle');
	const sub = p.perks?.styles.find((style) => style.description === 'subStyle');
	const keystoneId = primary?.selections[0]?.perk;
	const shards = p.perks?.statPerks;

	return {
		puuid: p.puuid,
		name: p.riotIdGameName || p.summonerName || '',
		tag: p.riotIdTagline ?? '',
		champion: championAssetId(p.championName),
		level: p.champLevel,
		teamId: p.teamId,
		win: p.win,
		kills: p.kills,
		deaths: p.deaths,
		assists: p.assists,
		kp: teamKills > 0 ? (p.kills + p.assists) / teamKills : 0,
		cs: p.totalMinionsKilled + p.neutralMinionsKilled,
		gold: p.goldEarned,
		damage: p.totalDamageDealtToChampions,
		taken: p.totalDamageTaken,
		vision: p.visionScore,
		controlWards: p.visionWardsBoughtInGame,
		items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5, p.item6],
		spells: [spells.get(p.summoner1Id) ?? null, spells.get(p.summoner2Id) ?? null],
		keystone: (keystoneId !== undefined && runes.get(keystoneId)) || null,
		subStyle: (sub && runes.get(sub.style)) || null,
		position: p.teamPosition ?? '',
		firstBlood: p.firstBloodKill === true,
		runes:
			primary && sub
				? {
						primaryStyle: primary.style,
						primary: primary.selections.map((s) => s.perk),
						subStyle: sub.style,
						sub: sub.selections.map((s) => s.perk),
						shards: shards ? [shards.offense, shards.flex, shards.defense] : [],
					}
				: null,
		place: 0,
		score: 50,
	};
}

/** Reduce una partida cruda (decenas de KB) a lo que la UI necesita. Devuelve null si el jugador no esta. */
export function summarizeMatch(match: RiotMatch, puuid: string, lookups: Lookups): MatchSummary | null {
	const { info } = match;
	const participants = info.participants;
	const self = participants.find((p) => p.puuid === puuid);
	if (!self) return null;

	const killsByTeam = new Map<number, number>();
	const goldByTeam = new Map<number, number>();
	for (const p of participants) {
		killsByTeam.set(p.teamId, (killsByTeam.get(p.teamId) ?? 0) + p.kills);
		goldByTeam.set(p.teamId, (goldByTeam.get(p.teamId) ?? 0) + p.goldEarned);
	}

	const players = participants.map((p) => toPlayerLine(p, killsByTeam.get(p.teamId) ?? 0, lookups));

	// Puntaje propio para ordenar a los diez: pelea, daño, vision y farmeo. No es una metrica de Riot.
	const score = (p: PlayerLine) =>
		p.kills * 3 + p.assists * 1.5 - p.deaths * 2.5 + p.damage / 1500 + p.vision * 0.15 + p.cs * 0.03 + p.kp * 10;
	[...players].sort((a, b) => score(b) - score(a)).forEach((p, i) => (p.place = i + 1));

	// Nota: el puntaje crudo no tiene escala, asi que se expresa en desvios respecto del promedio
	// del lobby. 50 es el jugador promedio de la partida y cada desvio estandar suma o resta 16.
	const raw = players.map(score);
	const average = raw.reduce((a, b) => a + b, 0) / Math.max(1, raw.length);
	const deviation = Math.sqrt(raw.reduce((sum, value) => sum + (value - average) ** 2, 0) / Math.max(1, raw.length)) || 1;
	players.forEach((p, i) => {
		p.score = Math.round(Math.min(99, Math.max(1, 50 + (((raw[i] ?? average) - average) / deviation) * 16)));
	});
	const me = players.find((p) => p.puuid === puuid);
	if (!me) return null;

	const teams: TeamLine[] = info.teams.map((team) => ({
		teamId: team.teamId,
		win: team.win,
		kills: killsByTeam.get(team.teamId) ?? 0,
		gold: goldByTeam.get(team.teamId) ?? 0,
		barons: team.objectives?.baron?.kills ?? 0,
		dragons: team.objectives?.dragon?.kills ?? 0,
		towers: team.objectives?.tower?.kills ?? 0,
	}));

	return {
		id: match.metadata.matchId,
		queueId: info.queueId,
		queue: queueName(info.queueId, info.gameMode),
		endedAt: info.gameEndTimestamp ?? info.gameCreation + info.gameDuration * 1000,
		duration: info.gameDuration,
		remake: self.gameEndedInEarlySurrender === true,
		multikill: self.largestMultiKill,
		me,
		players,
		teams,
		maxDamage: Math.max(1, ...players.map((p) => p.damage)),
		maxTaken: Math.max(1, ...players.map((p) => p.taken)),
	};
}
