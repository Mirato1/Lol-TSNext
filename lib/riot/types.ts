/* Respuestas crudas de la API de Riot (solo los campos que usamos). */

export interface RiotAccount {
	puuid: string;
	gameName: string;
	tagLine: string;
}

export interface RiotSummoner {
	puuid: string;
	profileIconId: number;
	revisionDate: number;
	summonerLevel: number;
}

export interface RiotLeagueEntry {
	queueType: string;
	tier: string;
	rank: string;
	leaguePoints: number;
	wins: number;
	losses: number;
	hotStreak: boolean;
}

export interface RiotMastery {
	championId: number;
	championLevel: number;
	championPoints: number;
}

export interface RiotPerkStyle {
	description: string;
	style: number;
	selections: { perk: number }[];
}

export interface RiotParticipant {
	puuid: string;
	riotIdGameName?: string;
	riotIdTagline?: string;
	summonerName?: string;
	championName: string;
	champLevel: number;
	teamId: number;
	win: boolean;
	kills: number;
	deaths: number;
	assists: number;
	goldEarned: number;
	totalMinionsKilled: number;
	neutralMinionsKilled: number;
	totalDamageDealtToChampions: number;
	totalDamageTaken: number;
	visionScore: number;
	visionWardsBoughtInGame: number;
	largestMultiKill: number;
	gameEndedInEarlySurrender?: boolean;
	summoner1Id: number;
	summoner2Id: number;
	item0: number;
	item1: number;
	item2: number;
	item3: number;
	item4: number;
	item5: number;
	item6: number;
	perks?: { styles: RiotPerkStyle[] };
}

export interface RiotTeam {
	teamId: number;
	win: boolean;
	objectives?: Partial<Record<'baron' | 'dragon' | 'tower' | 'champion', { kills: number }>>;
}

export interface RiotMatch {
	metadata: { matchId: string };
	info: {
		gameCreation: number;
		gameDuration: number;
		gameEndTimestamp?: number;
		gameMode: string;
		queueId: number;
		participants: RiotParticipant[];
		teams: RiotTeam[];
	};
}

/* Modelos compactos que viajan al cliente. */

export interface PlayerLine {
	puuid: string;
	name: string;
	tag: string;
	champion: string;
	level: number;
	teamId: number;
	win: boolean;
	kills: number;
	deaths: number;
	assists: number;
	/** Participacion en kills, 0 a 1. */
	kp: number;
	cs: number;
	gold: number;
	damage: number;
	taken: number;
	vision: number;
	controlWards: number;
	items: number[];
	/** Ids de Data Dragon, ej. "SummonerFlash". */
	spells: (string | null)[];
	/** Rutas de icono relativas a cdn/img. */
	keystone: string | null;
	subStyle: string | null;
}

export interface TeamLine {
	teamId: number;
	win: boolean;
	kills: number;
	gold: number;
	barons: number;
	dragons: number;
	towers: number;
}

export interface MatchSummary {
	id: string;
	queueId: number;
	queue: string;
	endedAt: number;
	/** Segundos. */
	duration: number;
	remake: boolean;
	multikill: number;
	me: PlayerLine;
	players: PlayerLine[];
	teams: TeamLine[];
	maxDamage: number;
	maxTaken: number;
}

export interface MatchPage {
	matches: MatchSummary[];
	nextStart: number | null;
}

export interface RankInfo {
	tier: string;
	division: string;
	lp: number;
	wins: number;
	losses: number;
	hotStreak: boolean;
}

export interface MasteryInfo {
	champion: string;
	name: string;
	level: number;
	points: number;
}
