'use client';

import { ArrowsClockwiseIcon } from '@phosphor-icons/react';
import { useEffect, useState, useTransition } from 'react';
import { refreshPlayer } from '@/app/actions';

const COOLDOWN_SECONDS = 30;

/** Pide datos frescos a Riot. El enfriamiento cuida el rate limit de la key. */
export function RefreshButton({ puuid }: { puuid: string }) {
	const [pending, startTransition] = useTransition();
	const [cooldown, setCooldown] = useState(0);

	useEffect(() => {
		if (cooldown <= 0) return;
		const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
		return () => clearTimeout(timer);
	}, [cooldown]);

	const blocked = pending || cooldown > 0;

	return (
		<button
			type='button'
			disabled={blocked}
			onClick={() => {
				setCooldown(COOLDOWN_SECONDS);
				startTransition(() => refreshPlayer(puuid));
			}}
			className='flex h-9 items-center gap-2 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-fg transition-[scale,opacity] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60'
		>
			<ArrowsClockwiseIcon size={16} weight='bold' className={pending ? 'animate-spin' : undefined} />
			<span className='font-mono tabular-nums'>
				{pending ? 'Actualizando' : cooldown > 0 ? `Listo, ${cooldown}s` : 'Actualizar'}
			</span>
		</button>
	);
}
