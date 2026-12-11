'use client';

import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { championIcon } from '@/lib/assets';
import { formatCompact, formatNumber, timeAgo } from '@/lib/format';
import type { MasteryInfo } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';

const SORTS = [
	{ id: 'points', label: 'Puntos' },
	{ id: 'level', label: 'Nivel' },
	{ id: 'recent', label: 'Último uso' },
	{ id: 'name', label: 'Nombre' },
] as const;

type SortId = (typeof SORTS)[number]['id'];

const comparators: Record<SortId, (a: MasteryInfo, b: MasteryInfo) => number> = {
	points: (a, b) => b.points - a.points,
	level: (a, b) => b.level - a.level || b.points - a.points,
	recent: (a, b) => b.lastPlayed - a.lastPlayed,
	name: (a, b) => a.name.localeCompare(b.name, 'es'),
};

/** Maestria de todos los campeones del jugador, con buscador y orden. */
export function MasteryGrid({ masteries, version, href }: { masteries: MasteryInfo[]; version: string; href: string }) {
	const [query, setQuery] = useState('');
	const [sort, setSort] = useState<SortId>('points');

	const visible = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return masteries.filter((m) => m.name.toLowerCase().includes(needle)).sort(comparators[sort]);
	}, [masteries, query, sort]);

	const total = masteries.reduce((sum, m) => sum + m.points, 0);
	const top = masteries.reduce((max, m) => Math.max(max, m.points), 1);

	return (
		<div className='grid gap-3'>
			<div className='panel flex flex-wrap items-center gap-x-8 gap-y-3 p-4'>
				<div>
					<p className='kicker'>Campeones</p>
					<p className='text-2xl leading-tight font-bold tabular-nums'>{masteries.length}</p>
				</div>
				<div>
					<p className='kicker'>Puntos totales</p>
					<p className='text-2xl leading-tight font-bold tabular-nums'>{formatNumber(total)}</p>
				</div>
				<div className='ml-auto flex flex-wrap items-center gap-3'>
					<label className='flex h-9 items-center gap-2 rounded-md border border-line-strong bg-panel-solid/80 px-3 focus-within:border-accent-hi/70'>
						<MagnifyingGlassIcon size={14} weight='bold' className='text-muted' />
						<span className='sr-only'>Buscar campeón</span>
						<input
							type='search'
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder='Buscar campeón'
							className='w-36 bg-transparent text-sm outline-none placeholder:text-muted'
						/>
					</label>
					<div role='group' aria-label='Ordenar por' className='flex gap-1'>
						{SORTS.map((option) => (
							<button
								key={option.id}
								type='button'
								aria-pressed={sort === option.id}
								onClick={() => setSort(option.id)}
								className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
									sort === option.id ? 'bg-fg text-bg' : 'text-muted hover:bg-fg/10 hover:text-fg'
								}`}
							>
								{option.label}
							</button>
						))}
					</div>
				</div>
			</div>

			{visible.length === 0 ? (
				<p className='panel p-8 text-center text-sm text-muted'>Ningún campeón coincide con la búsqueda.</p>
			) : (
				<ul className='grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-2'>
					{visible.map((mastery) => (
						<li key={mastery.champion}>
							{/* Cada tarjeta lleva al detalle de ese campeon en el perfil. */}
							<Link
								href={`${href}?campeon=${mastery.champion}`}
								scroll={false}
								prefetch={false}
								className='panel relative flex items-center gap-3 overflow-hidden p-2.5 transition-colors hover:border-accent/60'
							>
							{/* Barra de fondo: puntos en relacion al campeon mas jugado. */}
							<span
								aria-hidden
								className='absolute inset-y-0 left-0 bg-accent/15'
								style={{ width: `${(mastery.points / top) * 100}%` }}
							/>
							<div className='relative shrink-0'>
								<GameIcon src={championIcon(version, mastery.champion)} alt='' className='size-11 rounded-md' />
								<span className='absolute -right-1.5 -bottom-1.5 rounded-full bg-ember px-1.5 text-[10px] leading-4 font-bold text-bg tabular-nums'>
									{mastery.level}
								</span>
							</div>
							<div className='relative min-w-0 flex-1'>
								<p className='truncate text-sm leading-tight font-semibold'>{mastery.name}</p>
								<p className='text-xs text-muted' suppressHydrationWarning>
									{timeAgo(mastery.lastPlayed)}
								</p>
							</div>
							<p className='relative text-sm font-bold tabular-nums' title={`${formatNumber(mastery.points)} puntos`}>
								{formatCompact(mastery.points)}
							</p>
							</Link>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
