const relative = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
const integer = new Intl.NumberFormat('es-AR');

export function timeAgo(timestamp: number, now = Date.now()): string {
	const minutes = Math.round((timestamp - now) / 60_000);
	if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
	const hours = Math.round(minutes / 60);
	if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
	const days = Math.round(hours / 24);
	if (Math.abs(days) < 30) return relative.format(days, 'day');
	const months = Math.round(days / 30);
	if (Math.abs(months) < 12) return relative.format(months, 'month');
	return relative.format(Math.round(days / 365), 'year');
}

export function formatDuration(seconds: number): string {
	const m = Math.floor(seconds / 60);
	const s = Math.floor(seconds % 60);
	return `${m}:${s.toString().padStart(2, '0')}`;
}

export const formatNumber = (value: number) => integer.format(value);

export function formatCompact(value: number): string {
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
	return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : `${value}`;
}

export function kdaRatio(kills: number, deaths: number, assists: number): string {
	if (deaths === 0) return 'Perfecto';
	return ((kills + assists) / deaths).toFixed(2);
}

export function winRate(wins: number, losses: number): number {
	const games = wins + losses;
	return games === 0 ? 0 : Math.round((wins / games) * 100);
}

export function csPerMinute(cs: number, seconds: number): string {
	return seconds > 0 ? (cs / (seconds / 60)).toFixed(1) : '0.0';
}

const TIER_NAMES: Record<string, string> = {
	IRON: 'Hierro',
	BRONZE: 'Bronce',
	SILVER: 'Plata',
	GOLD: 'Oro',
	PLATINUM: 'Platino',
	EMERALD: 'Esmeralda',
	DIAMOND: 'Diamante',
	MASTER: 'Maestro',
	GRANDMASTER: 'Gran Maestro',
	CHALLENGER: 'Retador',
};

const APEX = new Set(['MASTER', 'GRANDMASTER', 'CHALLENGER']);

export function tierLabel(tier: string, division: string): string {
	const name = TIER_NAMES[tier] ?? tier;
	return APEX.has(tier) ? name : `${name} ${division}`;
}

/* Las dobles son demasiado comunes para destacarlas. */
const MULTIKILLS: Record<number, string> = { 3: 'Triple kill', 4: 'Quadra kill', 5: 'Pentakill' };

export const multikillLabel = (count: number): string | null => MULTIKILLS[Math.min(count, 5)] ?? null;
