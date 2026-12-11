'use client';

import { CheckCircleIcon, CircleNotchIcon, EyeIcon } from '@phosphor-icons/react';
import { useId, useState, useTransition } from 'react';
import { trackPlayer } from '@/app/actions';
import type { RegionId } from '@/lib/regions';

interface TrackButtonProps {
	region: RegionId;
	gameName: string;
	tagLine: string;
	/** El bot ya sigue a este jugador. */
	tracked: boolean;
}

/** Pide al bot de Discord que siga a este jugador. Antes de enviar pide la contraseña de administrador. */
export function TrackButton({ region, gameName, tagLine, tracked }: TrackButtonProps) {
	const inputId = useId();
	const [open, setOpen] = useState(false);
	const [done, setDone] = useState(tracked);
	const [error, setError] = useState<string | null>(null);
	const [pending, startTransition] = useTransition();

	if (done) {
		return (
			<span className='inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-bg/60 px-3 text-xs font-semibold text-fg/85'>
				<CheckCircleIcon size={15} weight='fill' className='text-ember' />
				Seguido por el bot
			</span>
		);
	}

	function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const password = String(new FormData(event.currentTarget).get('password') ?? '');
		setError(null);
		startTransition(async () => {
			const result = await trackPlayer(region, gameName, tagLine, password);
			if (result) setError(result);
			else {
				setDone(true);
				setOpen(false);
			}
		});
	}

	return (
		<div className='relative'>
			<button
				type='button'
				aria-expanded={open}
				onClick={() => setOpen((value) => !value)}
				className='inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-bg/60 px-3 text-xs font-bold tracking-wider uppercase transition-colors hover:border-accent-hi/70 hover:text-accent-hi'
			>
				<EyeIcon size={15} weight='bold' />
				Seguir con el bot
			</button>

			{open && (
				<form onSubmit={onSubmit} className='panel absolute top-full left-0 z-30 mt-2 w-72 bg-panel-solid p-3'>
					<label htmlFor={inputId} className='kicker block'>
						Contraseña de administrador
					</label>
					<div className='mt-2 flex gap-2'>
						<input
							id={inputId}
							name='password'
							type='password'
							autoFocus
							autoComplete='current-password'
							aria-invalid={error ? true : undefined}
							aria-describedby={error ? `${inputId}-error` : undefined}
							className='h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-bg px-2.5 text-sm outline-none focus:border-accent-hi/70'
						/>
						<button type='submit' disabled={pending} className='btn h-9 px-3 text-xs'>
							{pending ? <CircleNotchIcon size={14} weight='bold' className='animate-spin' /> : 'Seguir'}
						</button>
					</div>
					{error ? (
						<p id={`${inputId}-error`} role='alert' className='mt-2 text-xs font-medium text-accent-hi'>
							{error}
						</p>
					) : (
						<p className='mt-2 text-xs text-muted'>El bot va a publicar sus partidas en Discord y a guardar su LP.</p>
					)}
				</form>
			)}
		</div>
	);
}
