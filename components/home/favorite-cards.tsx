'use client';

import { StarIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { FavoriteCard } from '@/app/api/favorite/route';
import { MY_ACCOUNTS, type TrackedAccount } from '@/lib/accounts';
import { onFavoritesChange, readFavorites, sameAccount, toggleFavorite } from '@/lib/favorites';
import { AccountCard } from './account-card';

const keyOf = (account: TrackedAccount) => `${account.region}:${account.gameName}#${account.tagLine}`.toLowerCase();

/** Una tarjeta ya pedida: sus datos, o null si el pedido fallo. */
type Loaded = Record<string, FavoriteCard | null>;

/**
 * Tarjetas de los perfiles favoritos, con el mismo aspecto que las cuentas propias. Se dibujan dentro
 * de la grilla del home. Los favoritos estan en el localStorage, asi que todo pasa despues de hidratar.
 */
export function FavoriteCards({ version, offset }: { version: string; offset: number }) {
	const [favorites, setFavorites] = useState<TrackedAccount[]>([]);
	const [loaded, setLoaded] = useState<Loaded>({});

	useEffect(() => {
		// Las cuentas propias ya tienen su tarjeta fija.
		const sync = () => setFavorites(readFavorites().filter((favorite) => !MY_ACCOUNTS.some((mine) => sameAccount(mine, favorite))));
		sync();
		return onFavoritesChange(sync);
	}, []);

	useEffect(() => {
		let alive = true;
		for (const favorite of favorites) {
			const key = keyOf(favorite);
			if (key in loaded) continue;
			const query = new URLSearchParams({ region: favorite.region, name: favorite.gameName, tag: favorite.tagLine });
			fetch(`/api/favorite?${query}`)
				.then((res) => (res.ok ? (res.json() as Promise<FavoriteCard>) : null))
				.catch(() => null)
				.then((card) => alive && setLoaded((current) => ({ ...current, [key]: card })));
		}
		return () => {
			alive = false;
		};
		// `loaded` no va en las dependencias: solo evita repetir pedidos ya hechos.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [favorites]);

	return favorites.map((favorite, i) => {
		const key = keyOf(favorite);
		if (!(key in loaded)) return <div key={key} aria-hidden className='skeleton h-[7.75rem] rounded-lg' />;
		const card = loaded[key];
		return (
			// La estrella va por fuera del link de la tarjeta: un boton no puede vivir dentro de un enlace.
			<div key={key} className='relative grid'>
				<AccountCard
					account={card ? { ...favorite, gameName: card.gameName, tagLine: card.tagLine } : favorite}
					overview={card?.overview ?? null}
					recent={card?.recent ?? []}
					version={version}
					index={offset + i}
					favorite
				/>
				<button
					type='button'
					onClick={() => toggleFavorite(favorite)}
					aria-label={`Quitar a ${favorite.gameName} de favoritos`}
					title='Quitar de favoritos'
					className='absolute top-[1.375rem] right-3.5 grid size-8 place-items-center rounded-full text-ember transition-colors hover:bg-ember/15'
				>
					<StarIcon size={17} weight='fill' />
				</button>
			</div>
		);
	});
}
