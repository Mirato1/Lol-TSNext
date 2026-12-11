'use server';

import { createHash, timingSafeEqual } from 'node:crypto';
import { updateTag } from 'next/cache';
import { WATCHED_TAG, watchPlayer } from '@/lib/bot';
import { isRegion, parseRiotId } from '@/lib/regions';
import { playerTag } from '@/lib/riot/api';
import { tftTag } from '@/lib/tft/api';

/** Descarta el cache del jugador (perfil, rango e ids de partidas) y re-renderiza la ruta. */
export async function refreshPlayer(puuid: string, tftPuuid?: string): Promise<void> {
	if (!/^[\w-]{40,100}$/.test(puuid)) return;
	updateTag(playerTag(puuid));
	// TFT identifica al jugador con otro PUUID y cachea con su propio tag.
	if (tftPuuid && /^[\w-]{40,100}$/.test(tftPuuid)) updateTag(tftTag(tftPuuid));
}

/**
 * Le pide al bot que siga a un jugador. Devuelve el mensaje de error para mostrar, o null si salio bien.
 * La contraseña se compara en tiempo constante contra MIRATOP_ADMIN_PASSWORD; sin esa variable nadie puede usarlo.
 */
export async function trackPlayer(region: string, gameName: string, tagLine: string, password: string): Promise<string | null> {
	const expected = process.env.MIRATOP_ADMIN_PASSWORD;
	if (!expected) return 'Falta configurar MIRATOP_ADMIN_PASSWORD en el servidor.';
	const given = createHash('sha256').update(password).digest();
	const wanted = createHash('sha256').update(expected).digest();
	if (!timingSafeEqual(given, wanted)) return 'Contraseña incorrecta.';

	if (!isRegion(region) || !parseRiotId(`${gameName}#${tagLine}`, region)) return 'Riot ID inválido.';
	const error = await watchPlayer(region, gameName, tagLine);
	if (!error) updateTag(WATCHED_TAG);
	return error;
}
