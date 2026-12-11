import type { TrackedAccount } from './accounts';
import { isRegion } from './regions';

/*
 * Favoritos: perfiles que el visitante marca con la estrella. Viven en el localStorage de su
 * navegador (no hay cuentas de usuario), asi que estas funciones solo se llaman desde el cliente.
 */

const KEY = 'miratop:favorites';
const EVENT = 'miratop:favorites';
/** Cada favorito le cuesta pedidos a Riot al abrir el home: se limita la cantidad. */
export const FAVORITE_LIMIT = 6;

export const sameAccount = (a: TrackedAccount, b: TrackedAccount) =>
	a.region === b.region && a.gameName.toLowerCase() === b.gameName.toLowerCase() && a.tagLine.toLowerCase() === b.tagLine.toLowerCase();

export function readFavorites(): TrackedAccount[] {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter(
				(v): v is TrackedAccount =>
					typeof v?.gameName === 'string' && typeof v?.tagLine === 'string' && typeof v?.region === 'string' && isRegion(v.region),
			)
			.slice(0, FAVORITE_LIMIT);
	} catch {
		return [];
	}
}

/** Agrega o quita un favorito. Devuelve false si no se pudo agregar porque ya se llego al limite. */
export function toggleFavorite(account: TrackedAccount): boolean {
	const current = readFavorites();
	const exists = current.some((favorite) => sameAccount(favorite, account));
	if (!exists && current.length >= FAVORITE_LIMIT) return false;
	const next = exists ? current.filter((favorite) => !sameAccount(favorite, account)) : [...current, account];
	try {
		localStorage.setItem(KEY, JSON.stringify(next));
	} catch {
		/* almacenamiento bloqueado: no pasa nada */
	}
	window.dispatchEvent(new Event(EVENT));
	return true;
}

/** Avisa cuando cambian los favoritos, en esta pestaña o en otra. */
export function onFavoritesChange(listener: () => void): () => void {
	window.addEventListener(EVENT, listener);
	window.addEventListener('storage', listener);
	return () => {
		window.removeEventListener(EVENT, listener);
		window.removeEventListener('storage', listener);
	};
}
