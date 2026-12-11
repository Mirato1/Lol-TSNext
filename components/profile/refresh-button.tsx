'use client';

import { ArrowsClockwiseIcon } from '@phosphor-icons/react';
import { useEffect, useState, useTransition } from 'react';
import { refreshPlayer } from '@/app/actions';

const COOLDOWN_SECONDS = 30;

/** Pide datos frescos a Riot. El enfriamiento cuida el rate limit de la key. */
export function RefreshButton({ puuid, tftPuuid }: { puuid: string; tftPuuid?: string }) {
	const [pending, startTransition] = useTransition();
	const [cooldown, setCooldown] = useState(0);

	useEffect(() => {
		if (cooldown <= 0) return;
		const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
		return () => clearTimeout(timer);
	}, [cooldown]);

	return (
		<button
			type='button'
			disabled={pending || cooldown > 0}
			onClick={() => {
				setCooldown(COOLDOWN_SECONDS);
				startTransition(() => refreshPlayer(puuid, tftPuuid));
			}}
			className='btn h-9 px-4 text-xs'
		>
			<ArrowsClockwiseIcon size={15} weight='bold' className={pending ? 'animate-spin' : undefined} />
			<span className='tabular-nums'>{pending ? 'Actualizando' : cooldown > 0 ? `Listo, ${cooldown}s` : 'Actualizar'}</span>
		</button>
	);
}
