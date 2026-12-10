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
