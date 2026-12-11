/** Riot routing: cada servidor tiene un host de plataforma y un cluster regional. */
export const REGIONS = {
	las: { platform: 'la2', cluster: 'americas', label: 'LAS', defaultTag: 'LAS' },
	lan: { platform: 'la1', cluster: 'americas', label: 'LAN', defaultTag: 'LAN' },
	br: { platform: 'br1', cluster: 'americas', label: 'BR', defaultTag: 'BR1' },
	na: { platform: 'na1', cluster: 'americas', label: 'NA', defaultTag: 'NA1' },
	euw: { platform: 'euw1', cluster: 'europe', label: 'EUW', defaultTag: 'EUW' },
	eune: { platform: 'eun1', cluster: 'europe', label: 'EUNE', defaultTag: 'EUNE' },
	tr: { platform: 'tr1', cluster: 'europe', label: 'TR', defaultTag: 'TR1' },
	ru: { platform: 'ru', cluster: 'europe', label: 'RU', defaultTag: 'RU1' },
	me: { platform: 'me1', cluster: 'europe', label: 'ME', defaultTag: 'ME1' },
	kr: { platform: 'kr', cluster: 'asia', label: 'KR', defaultTag: 'KR1' },
	jp: { platform: 'jp1', cluster: 'asia', label: 'JP', defaultTag: 'JP1' },
	oce: { platform: 'oc1', cluster: 'sea', label: 'OCE', defaultTag: 'OCE' },
	sea: { platform: 'sg2', cluster: 'sea', label: 'SEA', defaultTag: 'SG2' },
	tw: { platform: 'tw2', cluster: 'sea', label: 'TW', defaultTag: 'TW2' },
	vn: { platform: 'vn2', cluster: 'sea', label: 'VN', defaultTag: 'VN2' },
} as const;

export type RegionId = keyof typeof REGIONS;

export const REGION_IDS = Object.keys(REGIONS) as RegionId[];

export function isRegion(value: string): value is RegionId {
	return Object.hasOwn(REGIONS, value);
}

/** "Mirato#LOGI" o "Mirato-LOGI" a sus partes. Sin tag usa el default del servidor. */
export function parseRiotId(input: string, region: RegionId): { gameName: string; tagLine: string } | null {
	const raw = input.trim();
	const sep = Math.max(raw.lastIndexOf('#'), raw.lastIndexOf('-'));
	const gameName = (sep > 0 ? raw.slice(0, sep) : raw).trim();
	const tagLine = (sep > 0 ? raw.slice(sep + 1) : REGIONS[region].defaultTag).trim();
	if (gameName.length < 3 || gameName.length > 16) return null;
	if (!/^[\p{L}\p{N}]{2,5}$/u.test(tagLine)) return null;
	return { gameName, tagLine };
}

interface PlayerRef {
	region: RegionId;
	gameName: string;
	tagLine: string;
}

/** Link al comparador con uno o los dos jugadores ya cargados. */
export function compareHref(a: PlayerRef, b?: PlayerRef): string {
	const query = new URLSearchParams({ ra: a.region, a: `${a.gameName}#${a.tagLine}` });
	if (b) {
		query.set('rb', b.region);
		query.set('b', `${b.gameName}#${b.tagLine}`);
	}
	return `/comparar?${query}`;
}

export function profileHref(region: RegionId, gameName: string, tagLine: string): string {
	return `/summoner/${region}/${encodeURIComponent(`${gameName}-${tagLine}`)}`;
}
