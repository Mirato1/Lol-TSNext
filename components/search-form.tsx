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

	return (
		<form onSubmit={onSubmit} noValidate className={hero ? 'w-full max-w-xl' : 'w-72 lg:w-80'}>
			<label htmlFor={inputId} className={hero ? 'kicker mb-2 block' : 'sr-only'}>
				Buscar jugador por Riot ID
			</label>
			<div
				className={`flex items-stretch rounded-lg border bg-panel-solid/80 backdrop-blur-md transition-[border-color,box-shadow] focus-within:border-accent-hi/70 focus-within:shadow-[0_0_0_4px_rgb(207_47_42/0.18)] ${
					error ? 'border-loss' : 'border-line-strong'
				} ${hero ? 'h-14 p-1.5' : 'h-9 p-1'}`}
			>
				<select
					name='region'
					aria-label='Servidor'
					ref={selectRef}
					defaultValue='las'
					className={`cursor-pointer rounded-md bg-transparent font-semibold text-fg outline-none hover:bg-panel-2 ${
						hero ? 'px-2 text-sm' : 'px-1 text-xs'
					}`}
				>
					{REGION_IDS.map((id) => (
						<option key={id} value={id} className='bg-panel-solid text-fg'>
							{REGIONS[id].label}
						</option>
					))}
				</select>
				<span aria-hidden className='mx-1 my-1.5 w-px bg-line-strong' />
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
					className={`min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-muted ${
						hero ? 'px-3 text-lg' : 'px-2 text-sm'
					}`}
				/>
				<button type='submit' disabled={pending} aria-label={hero ? undefined : 'Buscar'} className={`btn shrink-0 ${hero ? 'px-5 text-sm' : 'px-2'}`}>
					{pending ? (
						<CircleNotchIcon size={hero ? 16 : 14} weight='bold' className='animate-spin' />
					) : (
						<MagnifyingGlassIcon size={hero ? 16 : 14} weight='bold' />
					)}
					{hero && <span>Buscar</span>}
				</button>
			</div>
			{error && (
				<p id={`${inputId}-error`} role='alert' className='mt-2 text-sm font-medium text-accent-hi'>
					{error}
				</p>
			)}
		</form>
	);
}
