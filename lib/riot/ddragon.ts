import 'server-only';
import { cache } from 'react';
import type { ItemInfo, RuneTree } from './types';

const BASE = 'https://ddragon.leagueoflegends.com';
const FALLBACK_VERSION = '16.24.1';

async function getJson<T>(url: string, revalidate: number | false): Promise<T> {
	const res = await fetch(url, revalidate === false ? { cache: 'force-cache' } : { next: { revalidate } });
	if (!res.ok) throw new Error(`Data Dragon respondio ${res.status}`);
	return (await res.json()) as T;
}

/** Ultimo parche publicado. Se revisa una vez por hora. */
export const getVersion = cache(async (): Promise<string> => {
	try {
		const versions = await getJson<string[]>(`${BASE}/api/versions.json`, 3600);
		return versions[0] ?? FALLBACK_VERSION;
	} catch {
		return FALLBACK_VERSION;
	}
});

/** Id numerico de hechizo de invocador a id de Data Dragon ("SummonerFlash"). */
export const getSpellMap = cache(async (version: string): Promise<Map<number, string>> => {
	const json = await getJson<{ data: Record<string, { id: string; key: string }> }>(
		`${BASE}/cdn/${version}/data/en_US/summoner.json`,
		false,
	);
	return new Map(Object.values(json.data).map((spell) => [Number(spell.key), spell.id]));
});

interface RawRuneTree {
	id: number;
	name: string;
	icon: string;
	slots: { runes: { id: number; name: string; icon: string; shortDesc: string }[] }[];
}

/** Id de runa o de rama a la ruta de su icono. */
export const getRuneMap = cache(async (version: string): Promise<Map<number, string>> => {
	const trees = await getJson<RawRuneTree[]>(`${BASE}/cdn/${version}/data/es_AR/runesReforged.json`, false);
	const map = new Map<number, string>();
	for (const tree of trees) {
		map.set(tree.id, tree.icon);
		for (const slot of tree.slots) for (const rune of slot.runes) map.set(rune.id, rune.icon);
	}
	return map;
});

/** Key numerica de campeon a su id de Data Dragon y nombre visible. */
export const getChampionMap = cache(async (version: string): Promise<Map<number, { id: string; name: string; title: string }>> => {
	const json = await getJson<{ data: Record<string, { id: string; key: string; name: string; title: string }> }>(
		`${BASE}/cdn/${version}/data/es_AR/champion.json`,
		false,
	);
	return new Map(Object.values(json.data).map((champ) => [Number(champ.key), { id: champ.id, name: champ.name, title: champ.title }]));
});

/** Arboles de runas completos (todas las opciones de cada fila), para la vista detallada. */
export const getRuneTrees = cache(async (version: string): Promise<RuneTree[]> => {
	const trees = await getJson<RawRuneTree[]>(`${BASE}/cdn/${version}/data/es_AR/runesReforged.json`, false);
	const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
	return trees.map((tree) => ({
		id: tree.id,
		name: tree.name,
		icon: tree.icon,
		slots: tree.slots.map((slot) =>
			slot.runes.map((rune) => ({ id: rune.id, name: rune.name, icon: rune.icon, desc: plain(rune.shortDesc) })),
		),
	}));
});

/** Pasa el HTML de Data Dragon a texto plano con saltos de linea. */
const plainText = (html: string) =>
	html
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<\/(stats|mainText|li|passive|active)>/gi, '\n')
		.replace(/<[^>]+>/g, '')
		.replace(/[ \t]+/g, ' ')
		.replace(/\n\s*\n+/g, '\n')
		.trim();

/** Todos los objetos del parche, compactos, para los tooltips. */
export const getItemMap = cache(async (version: string): Promise<Record<string, ItemInfo>> => {
	const json = await getJson<{ data: Record<string, { name: string; description: string; gold: { total: number } }> }>(
		`${BASE}/cdn/${version}/data/es_AR/item.json`,
		false,
	);
	const items: Record<string, ItemInfo> = {};
	for (const [id, item] of Object.entries(json.data)) {
		items[id] = { name: plainText(item.name), desc: plainText(item.description).slice(0, 520), gold: item.gold.total };
	}
	return items;
});

/** Ids de las botas terminadas (las basicas de 300 de oro no cuentan). */
export const getBootIds = cache(async (version: string): Promise<Set<number>> => {
	const json = await getJson<{ data: Record<string, { tags?: string[]; gold: { total: number } }> }>(
		`${BASE}/cdn/${version}/data/es_AR/item.json`,
		false,
	);
	const boots = new Set<number>();
	for (const [id, item] of Object.entries(json.data)) {
		if (item.tags?.includes('Boots') && item.gold.total > 300) boots.add(Number(id));
	}
	return boots;
});

/** Las cuatro habilidades (Q W E R) de un campeon. */
export const getChampionSpells = cache(async (version: string, champion: string): Promise<{ name: string; icon: string }[]> => {
	const json = await getJson<{ data: Record<string, { spells: { name: string; image: { full: string } }[] }> }>(
		`${BASE}/cdn/${version}/data/es_AR/champion/${champion}.json`,
		false,
	);
	const spells = Object.values(json.data)[0]?.spells ?? [];
	return spells.map((spell) => ({ name: spell.name, icon: spell.image.full }));
});

/** Resumen corto de la historia de cada campeon, por id de Data Dragon. */
export const getChampionBlurbs = cache(async (version: string): Promise<Map<string, string>> => {
	const json = await getJson<{ data: Record<string, { id: string; blurb: string }> }>(
		`${BASE}/cdn/${version}/data/es_AR/champion.json`,
		false,
	);
	return new Map(Object.values(json.data).map((champ) => [champ.id, champ.blurb]));
});
