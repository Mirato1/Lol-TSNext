'use client';

import { CheckCircleIcon, CircleNotchIcon, EyeIcon } from '@phosphor-icons/react';
import { useId, useRef, useState, useTransition } from 'react';
import { trackPlayer } from '@/app/actions';
import type { RegionId } from '@/lib/regions';

interface TrackButtonProps {
	region: RegionId;
	gameName: string;
	tagLine: string;
	/** El bot ya sigue a este jugador. */
	tracked: boolean;
}

/**
 * Pide al bot de Discord que siga a este jugador. Antes de enviar pide la contraseña de administrador
 * en un dialogo modal nativo: se dibuja en la capa superior del navegador, asi nada de la pagina lo tapa.
 */
export function TrackButton({ region, gameName, tagLine, tracked }: TrackButtonProps) {
	const inputId = useId();
	const dialogRef = useRef<HTMLDialogElement>(null);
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
				dialogRef.current?.close();
				setDone(true);
			}
		});
	}

	return (
		<>
			<button
				type='button'
				onClick={() => {
					setError(null);
					dialogRef.current?.showModal();
				}}
				className='inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-bg/60 px-3 text-xs font-bold tracking-wider uppercase transition-colors hover:border-accent-hi/70 hover:text-accent-hi'
			>
				<EyeIcon size={15} weight='bold' />
				Seguir con el bot
			</button>

			<dialog
				ref={dialogRef}
				aria-labelledby={`${inputId}-title`}
				// Clic en el fondo (fuera del contenido) cierra el dialogo.
				onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
				className='m-auto w-[min(24rem,calc(100vw-2rem))] rounded-lg border border-line-strong bg-panel-solid p-0 text-fg shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9)] backdrop:bg-black/70 backdrop:backdrop-blur-sm'
			>
				<form onSubmit={onSubmit} className='grid gap-4 p-5'>
					<div>
						<h2 id={`${inputId}-title`} className='text-lg font-bold'>
							Seguir a {gameName}
							<span className='ml-1 text-sm font-medium text-muted'>#{tagLine}</span>
						</h2>
						<p className='mt-1 text-sm text-muted'>El bot va a publicar sus partidas en Discord y a guardar su historial de LP.</p>
					</div>

					<div>
						<label htmlFor={inputId} className='kicker mb-2 block'>
							Contraseña de administrador
						</label>
						<input
							id={inputId}
							name='password'
							type='password'
							autoFocus
							autoComplete='current-password'
							aria-invalid={error ? true : undefined}
							aria-describedby={error ? `${inputId}-error` : undefined}
							className={`h-10 w-full rounded-md border bg-bg px-3 text-sm outline-none focus:border-accent-hi/70 ${
								error ? 'border-loss' : 'border-line-strong'
							}`}
						/>
						{error && (
							<p id={`${inputId}-error`} role='alert' className='mt-2 text-sm font-medium text-accent-hi'>
								{error}
							</p>
						)}
					</div>

					<div className='flex justify-end gap-2'>
						<button
							type='button'
							onClick={() => dialogRef.current?.close()}
							className='h-9 rounded-md px-3 text-xs font-bold tracking-wider text-muted uppercase transition-colors hover:text-fg'
						>
							Cancelar
						</button>
						<button type='submit' disabled={pending} className='btn h-9 min-w-24 px-4 text-xs'>
							{pending ? <CircleNotchIcon size={14} weight='bold' className='animate-spin' /> : 'Seguir'}
						</button>
					</div>
				</form>
			</dialog>
		</>
	);
}
