'use client';

import { CircleNotchIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { REGIONS, REGION_IDS, isRegion, parseRiotId, profileHref, type RegionId } from '@/lib/regions';

const REGION_KEY = 'miratop:region';

function storedRegion(): RegionId {
	try {
		const value = localStorage.getItem(REGION_KEY) ?? '';
		return isRegion(value) ? value : 'las';
	} catch {
		return 'las';
	}
}

interface SearchFormProps {
	variant: 'hero' | 'compact';
	/** Servidor preseleccionado. Sin esto se usa el ultimo que eligio el usuario. */
	region?: RegionId;
}

export function SearchForm({ variant, region }: SearchFormProps) {
	const router = useRouter();
	const inputId = useId();
	const selectRef = useRef<HTMLSelectElement>(null);
	const [error, setError] = useState<string | null>(null);
	const [pending, startTransition] = useTransition();
	const hero = variant === 'hero';

	// Despues de hidratar: el servidor de la pagina actual, o el ultimo usado.
	useEffect(() => {
		if (selectRef.current) selectRef.current.value = region ?? storedRegion();
	}, [region]);

	function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const selected = String(data.get('region'));
		const target = isRegion(selected) ? selected : 'las';
		const riotId = parseRiotId(String(data.get('riotId') ?? ''), target);
		if (!riotId) {
			setError('Escribí un Riot ID válido, por ejemplo Mirato#LOGI.');
			return;
		}
		setError(null);
		try {
			localStorage.setItem(REGION_KEY, target);
		} catch {
			/* almacenamiento bloqueado: no pasa nada */
		}
		startTransition(() => router.push(profileHref(target, riotId.gameName, riotId.tagLine)));
	}

	const height = hero ? 'h-12' : 'h-9';

	return (
		<form onSubmit={onSubmit} noValidate className={hero ? 'w-full max-w-xl' : 'w-72 lg:w-80'}>
			<label htmlFor={inputId} className={hero ? 'mb-2 block text-sm font-medium text-fg' : 'sr-only'}>
				Buscar jugador por Riot ID
			</label>
			<div
				className={`flex items-center rounded-lg border bg-surface transition-colors focus-within:border-accent ${
					error ? 'border-loss' : 'border-line'
				} ${height}`}
			>
				<select
					name='region'
					aria-label='Servidor'
					ref={selectRef}
					defaultValue='las'
					className={`h-full cursor-pointer rounded-l-lg border-r border-line bg-transparent font-mono font-medium text-fg outline-none ${
						hero ? 'px-3 text-sm' : 'px-2 text-xs'
					}`}
				>
					{REGION_IDS.map((id) => (
						<option key={id} value={id} className='bg-surface text-fg'>
							{REGIONS[id].label}
						</option>
					))}
				</select>
				<input
					id={inputId}
					name='riotId'
					type='text'
					autoComplete='off'
					spellCheck={false}
					placeholder='Nombre#TAG'
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? `${inputId}-error` : undefined}
					onChange={() => error && setError(null)}
					className={`h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-muted ${
						hero ? 'px-4 text-base' : 'px-3 text-sm'
					}`}
				/>
				<button
					type='submit'
					disabled={pending}
					aria-label={hero ? undefined : 'Buscar'}
					className={`m-1 flex h-[calc(100%-0.5rem)] items-center gap-2 rounded-md bg-accent font-semibold text-accent-fg transition-transform active:scale-[0.97] disabled:opacity-70 ${
						hero ? 'px-5 text-sm' : 'px-2.5'
					}`}
				>
					{pending ? (
						<CircleNotchIcon size={16} weight='bold' className='animate-spin' />
					) : (
						<MagnifyingGlassIcon size={16} weight='bold' />
					)}
					{hero && <span>Buscar</span>}
				</button>
			</div>
			{error && (
				<p id={`${inputId}-error`} role='alert' className='mt-2 text-sm text-loss'>
					{error}
				</p>
			)}
		</form>
	);
}
