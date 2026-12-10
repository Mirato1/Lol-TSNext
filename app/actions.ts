'use server';

import { updateTag } from 'next/cache';
import { playerTag } from '@/lib/riot/api';

/** Descarta el cache del jugador (perfil, rango e ids de partidas) y re-renderiza la ruta. */
export async function refreshPlayer(puuid: string): Promise<void> {
	if (!/^[\w-]{40,100}$/.test(puuid)) return;
	updateTag(playerTag(puuid));
}
