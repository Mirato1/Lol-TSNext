'use client';

import { StarIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { TrackedAccount } from '@/lib/accounts';
import { FAVORITE_LIMIT, onFavoritesChange, readFavorites, sameAccount, toggleFavorite } from '@/lib/favorites';

/** Estrella del perfil: lo guarda como favorito en este navegador para verlo como tarjeta en el home. */
export function FavoriteButton({ region, gameName, tagLine }: TrackedAccount) {
	const [saved, setSaved] = useState(false);
	const [full, setFull] = useState(false);

	useEffect(() => {
		const sync = () => setSaved(readFavorites().some((favorite) => sameAccount(favorite, { region, gameName, tagLine })));
		sync();
		return onFavoritesChange(sync);
	}, [region, gameName, tagLine]);

	return (
		<button
			type='button'
			aria-pressed={saved}
			title={full ? `Ya tenés ${FAVORITE_LIMIT} favoritos: quitá uno para agregar otro.` : saved ? 'Quitar de favoritos' : 'Mostrar este perfil en el inicio'}
			onClick={() => setFull(!toggleFavorite({ region, gameName, tagLine }))}
			className={`flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold tracking-wide backdrop-blur-md transition-colors ${
				saved ? 'border-ember/60 bg-ember/15 text-ember hover:bg-ember/25' : 'border-line-strong bg-bg/70 text-fg/75 hover:bg-fg/10 hover:text-fg'
			}`}
		>
			<StarIcon size={14} weight={saved ? 'fill' : 'bold'} />
			{full ? `Máximo ${FAVORITE_LIMIT}` : 'Favorito'}
		</button>
	);
}
