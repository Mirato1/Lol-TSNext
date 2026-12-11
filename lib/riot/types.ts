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
	lastPlayTime: number;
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
	teamPosition?: string;
	firstBloodKill?: boolean;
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
	perks?: { styles: RiotPerkStyle[]; statPerks?: { offense: number; flex: number; defense: number } };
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
	/** TOP, JUNGLE, MIDDLE, BOTTOM, UTILITY o vacio si el modo no tiene posiciones. */
	position: string;
	firstBlood: boolean;
	/** Pagina de runas completa, por id. */
	runes: RunePage | null;
	/** Puesto entre los diez jugadores segun el puntaje de la partida (1 es el mejor). */
	place: number;
	/** Nota de 1 a 99 relativa al lobby: 50 es el promedio de los diez jugadores de esa partida. */
	score: number;
}

export interface RunePage {
	primaryStyle: number;
	primary: number[];
	subStyle: number;
	sub: number[];
	shards: number[];
}

/** Arbol de runas listo para dibujar. */
export interface RuneTree {
	id: number;
	name: string;
	icon: string;
	slots: { id: number; name: string; icon: string; desc: string }[][];
}

export interface LiveGame {
	champion: string;
	queue: string;
	startedAt: number;
}

export interface LivePlayer {
	puuid: string | null;
	name: string;
	tag: string;
	champion: string;
	championName: string;
	teamId: number;
	spells: (string | null)[];
	keystone: string | null;
	/** Rango de Solo/Duo, o null si no esta clasificado o no se pudo consultar. */
	rank: RankInfo | null;
}

export interface LiveDetail {
	queue: string;
	startedAt: number;
	players: LivePlayer[];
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
	/** LP ganado o perdido en esta partida, cuando el historial del bot permite saberlo. */
	lp?: number;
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
	lastPlayed: number;
	/** Epiteto del campeon, ej. "la Espada Darkin". */
	title: string;
}

/** Nombre, descripcion en texto plano y precio de un objeto, para el tooltip. */
export interface ItemInfo {
	name: string;
	desc: string;
	gold: number;
}

/** Como armo su partida un jugador: compras por minuto y orden de habilidades. */
export interface BuildInfo {
	purchases: { minute: number; items: number[] }[];
	/** Habilidad subida en cada nivel: 1 Q, 2 W, 3 E, 4 R. */
	skills: number[];
	/** Las cuatro habilidades del campeon, en orden Q W E R. */
	spells: { name: string; icon: string }[];
}
