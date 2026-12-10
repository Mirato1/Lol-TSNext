/* URLs de assets. Sin secretos: se puede importar desde el cliente. */

const DDRAGON = 'https://ddragon.leagueoflegends.com/cdn';
const CDRAGON = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images';

export const championIcon = (version: string, champion: string) => `${DDRAGON}/${version}/img/champion/${champion}.png`;
export const itemIcon = (version: string, item: number) => `${DDRAGON}/${version}/img/item/${item}.png`;
export const spellIcon = (version: string, spell: string) => `${DDRAGON}/${version}/img/spell/${spell}.png`;
export const profileIcon = (version: string, icon: number) => `${DDRAGON}/${version}/img/profileicon/${icon}.png`;
export const runeIcon = (path: string) => `${DDRAGON}/img/${path}`;
export const championSplash = (champion: string) => `${DDRAGON}/img/champion/splash/${champion}_0.jpg`;
export const tierCrest = (tier: string) => `${CDRAGON}/ranked-mini-crests/${tier.toLowerCase()}.svg`;
export const positionIcon = (position: string) =>
	`${CDRAGON.replace('/images', '/svg')}/position-${position.toLowerCase()}.svg`;

/** Fragmentos de estadistica: Data Dragon no los publica, asi que se listan a mano. */
export const STAT_SHARDS: Record<number, { name: string; icon: string }> = {
	5008: { name: 'Fuerza adaptable', icon: 'perk-images/StatMods/StatModsAdaptiveForceIcon.png' },
	5005: { name: 'Velocidad de ataque', icon: 'perk-images/StatMods/StatModsAttackSpeedIcon.png' },
	5007: { name: 'Aceleración de habilidades', icon: 'perk-images/StatMods/StatModsCDRScalingIcon.png' },
	5010: { name: 'Velocidad de movimiento', icon: 'perk-images/StatMods/StatModsMovementSpeedIcon.png' },
	5001: { name: 'Vida progresiva', icon: 'perk-images/StatMods/StatModsHealthScalingIcon.png' },
	5011: { name: 'Vida', icon: 'perk-images/StatMods/StatModsHealthPlusIcon.png' },
	5013: { name: 'Tenacidad y resistencia a ralentizaciones', icon: 'perk-images/StatMods/StatModsTenacityIcon.png' },
};

/** Opciones de cada fila de fragmentos, en el orden del cliente. */
export const SHARD_ROWS = [
	[5008, 5005, 5007],
	[5008, 5010, 5001],
	[5011, 5013, 5001],
] as const;
