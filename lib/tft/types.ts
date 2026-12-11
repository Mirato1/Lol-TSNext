/* Respuestas crudas de la API de TFT (solo los campos que usamos). */

export interface RiotTftParticipant {
	puuid: string;
	riotIdGameName?: string;
	riotIdTagline?: string;
	placement: number;
	level: number;
	last_round: number;
	players_eliminated: number;
	total_damage_to_players: number;
	gold_left: number;
	traits: { name: string; num_units: number; style: number; tier_current: number; tier_total: number }[];
	units: { character_id: string; itemNames?: string[]; tier: number; rarity: number }[];
}

export interface RiotTftMatch {
	metadata: { match_id: string };
	info: {
		game_datetime: number;
		game_length: number;
		queue_id?: number;
		queueId?: number;
		tft_game_type?: string;
		tft_set_number?: number;
		participants: RiotTftParticipant[];
	};
}

/* Modelos compactos que viajan al cliente. */

export interface TftItem {
	name: string;
	/** Archivo de icono dentro de img/tft-item. */
	icon: string | null;
}

export interface TftUnit {
	id: string;
	name: string;
	/** Costo en oro (1 a 5, o mas para unidades especiales). */
	cost: number;
	/** Estrellas (1 a 3, o 4 en algunos sets). */
	stars: number;
	icon: string | null;
	items: TftItem[];
}

export interface TftTrait {
	id: string;
	name: string;
	icon: string | null;
	units: number;
	/** 1 bronce, 2 plata, 3 oro, 4 prismatico. Las inactivas no se incluyen. */
	style: number;
}

export interface TftPlayer {
	puuid: string;
	name: string;
	tag: string;
	placement: number;
	level: number;
	damage: number;
	eliminated: number;
	lastRound: number;
	traits: TftTrait[];
	units: TftUnit[];
}

export interface TftMatchSummary {
	id: string;
	queueId: number;
	queue: string;
	set: number;
	endedAt: number;
	/** Segundos. */
	duration: number;
	me: TftPlayer;
	players: TftPlayer[];
}

export interface TftMatchPage {
	matches: TftMatchSummary[];
	nextStart: number | null;
}

export interface TftRank {
	queue: string;
	tier: string;
	division: string;
	lp: number;
	wins: number;
	losses: number;
}
