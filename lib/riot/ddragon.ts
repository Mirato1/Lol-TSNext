import 'server-only';
import { cache } from 'react';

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

interface RuneTree {
	id: number;
	icon: string;
	slots: { runes: { id: number; icon: string }[] }[];
}

/** Id de runa o de rama a la ruta de su icono. */
export const getRuneMap = cache(async (version: string): Promise<Map<number, string>> => {
	const trees = await getJson<RuneTree[]>(`${BASE}/cdn/${version}/data/en_US/runesReforged.json`, false);
	const map = new Map<number, string>();
	for (const tree of trees) {
		map.set(tree.id, tree.icon);
		for (const slot of tree.slots) for (const rune of slot.runes) map.set(rune.id, rune.icon);
	}
	return map;
});

/** Key numerica de campeon a su id de Data Dragon y nombre visible. */
export const getChampionMap = cache(async (version: string): Promise<Map<number, { id: string; name: string }>> => {
	const json = await getJson<{ data: Record<string, { id: string; key: string; name: string }> }>(
		`${BASE}/cdn/${version}/data/es_AR/champion.json`,
		false,
	);
	return new Map(Object.values(json.data).map((champ) => [Number(champ.key), { id: champ.id, name: champ.name }]));
});
