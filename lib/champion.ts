import type { ItemInfo, MatchSummary } from './riot/types';

/* Vista de un campeon dentro del perfil: que arma, que runas lleva y contra quien juega. */

export interface Usage {
	games: number;
	wins: number;
}

export interface ChampionReport {
	games: number;
	wins: number;
	/** LP sumado de las partidas donde el historial del bot permitio saberlo; null si no hubo ninguna. */
	lp: number | null;
	items: (Usage & { id: number })[];
	/** Botas terminadas; van aparte porque cuestan menos que un objeto completo. */
	boots: (Usage & { id: number })[];
	/** Combinaciones de runa clave y rama secundaria (rutas de icono). */
	runes: (Usage & { keystone: string; subStyle: string | null })[];
	/** Pares de hechizos de invocador (ids de Data Dragon). */
	spells: (Usage & { pair: string[] })[];
	/** Campeones rivales de linea. */
	rivals: (Usage & { champion: string })[];
}

/** Un objeto cuenta como "completo" desde este precio: deja afuera componentes, wards y consumibles. */
const FULL_ITEM_GOLD = 2000;

function count<K>(map: Map<K, Usage>, key: K, win: boolean) {
	const usage = map.get(key) ?? { games: 0, wins: 0 };
	usage.games++;
	if (win) usage.wins++;
	map.set(key, usage);
}

const ranked = <K>(map: Map<K, Usage>, limit: number) =>
	[...map.entries()].sort((a, b) => b[1].games - a[1].games || b[1].wins - a[1].wins).slice(0, limit);

/** Resume las partidas de un jugador con un campeon. `matches` ya viene filtrado por ese campeon. */
export function championReport(matches: MatchSummary[], catalog: Record<string, ItemInfo>, bootIds: Set<number>): ChampionReport {
	const played = matches.filter((m) => !m.remake);
	const items = new Map<number, Usage>();
	const boots = new Map<number, Usage>();
	const runes = new Map<string, Usage>();
	const spells = new Map<string, Usage>();
	const rivals = new Map<string, Usage>();
	let lp: number | null = null;

	for (const m of played) {
		const { me } = m;
		if (m.lp !== undefined) lp = (lp ?? 0) + m.lp;

		// Un mismo objeto repetido en la partida cuenta una sola vez.
		for (const id of new Set(me.items)) {
			if (bootIds.has(id)) count(boots, id, me.win);
			else if ((catalog[id]?.gold ?? 0) >= FULL_ITEM_GOLD) count(items, id, me.win);
		}
		if (me.keystone) count(runes, `${me.keystone}|${me.subStyle ?? ''}`, me.win);

		const pair = me.spells.filter((spell): spell is string => spell !== null).sort();
		if (pair.length === 2) count(spells, pair.join('|'), me.win);

		const rival = me.position ? m.players.find((p) => p.teamId !== me.teamId && p.position === me.position) : undefined;
		if (rival) count(rivals, rival.champion, me.win);
	}

	return {
		games: played.length,
		wins: played.filter((m) => m.me.win).length,
		lp,
		items: ranked(items, 8).map(([id, usage]) => ({ id, ...usage })),
		boots: ranked(boots, 3).map(([id, usage]) => ({ id, ...usage })),
		runes: ranked(runes, 3).map(([key, usage]) => {
			const [keystone = '', subStyle = ''] = key.split('|');
			return { keystone, subStyle: subStyle || null, ...usage };
		}),
		spells: ranked(spells, 2).map(([key, usage]) => ({ pair: key.split('|'), ...usage })),
		rivals: ranked(rivals, 6).map(([champion, usage]) => ({ champion, ...usage })),
	};
}
