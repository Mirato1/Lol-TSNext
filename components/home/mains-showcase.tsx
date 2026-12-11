'use client';

import Image from 'next/image';
import { useState } from 'react';
import { championIcon, championSplash } from '@/lib/assets';
import { formatCompact, formatNumber, timeAgo } from '@/lib/format';
import { GameIcon } from '../game-icon';

export interface MainChampion {
	champion: string;
	name: string;
	title: string;
	/** Resumen corto de su historia. */
	blurb: string;
	points: number;
	level: number;
	lastPlayed: number;
	owner: string;
}

/**
 * Vitrina de campeones, al estilo de la seleccion de campeon: el elegido ocupa todo el cuadro,
 * con su nombre enorme en contorno detras y su numero en el ranking personal. Abajo esta la fila
 * para cambiar. Avanza sola; se pausa al pasar el mouse o enfocar. El avance lo marca la barra de
 * progreso (animacion CSS), asi que con reduced motion queda quieta.
 */
export function MainsShowcase({ mains, version }: { mains: MainChampion[]; version: string }) {
	const [active, setActive] = useState(0);
	const current = mains[active] ?? mains[0];
	if (!current) return null;
	const total = Math.max(1, mains.reduce((sum, main) => sum + main.points, 0));
	const share = Math.round((current.points / total) * 100);

	return (
		<div className='showcase relative isolate overflow-hidden rounded-xl border border-line'>
			{mains.map((main, i) => (
				<Image
					key={main.champion}
					src={championSplash(main.champion)}
					alt=''
					fill
					sizes='(min-width: 1400px) 1400px, 100vw'
					priority={i === 0}
					className={`-z-20 object-cover object-[50%_20%] transition-[opacity,scale] duration-[1400ms] ease-out-expo ${
						i === active ? 'scale-100 opacity-100' : 'scale-110 opacity-0'
					}`}
				/>
			))}
			<div aria-hidden className='absolute inset-0 -z-20 bg-[linear-gradient(90deg,var(--bg)_0%,rgb(9_8_10/0.8)_36%,transparent_72%),linear-gradient(0deg,var(--bg)_4%,transparent_48%)]' />

			{/* Nombre gigante en contorno: da escala y cambia con cada campeon. */}
			<p
				key={`ghost-${current.champion}`}
				aria-hidden
				className='rise display pointer-events-none absolute top-4 right-4 -z-10 max-w-full truncate text-[clamp(5rem,17vw,15rem)] leading-[0.85] font-black text-transparent opacity-40 [-webkit-text-stroke:1.5px_var(--fg)] sm:right-8'
			>
				{current.name}
			</p>

			<div className='flex min-h-[36rem] flex-col justify-end gap-8 p-5 sm:p-8 lg:min-h-[42rem]'>
				{/* La key reinicia la animacion de entrada al cambiar de campeon. */}
				<div key={current.champion} className='max-w-xl'>
					<p className='rise flex items-baseline gap-3'>
						<span className='display text-5xl font-black text-ember tabular-nums sm:text-6xl'>{String(active + 1).padStart(2, '0')}</span>
						<span className='text-sm font-semibold tracking-wide text-ember capitalize'>{current.title}</span>
					</p>
					<h3 style={{ '--i': 1 } as React.CSSProperties} className='rise display mt-2 text-6xl font-black sm:text-8xl'>
						{current.name}
					</h3>
					<p style={{ '--i': 2 } as React.CSSProperties} className='rise mt-4 line-clamp-3 max-w-[52ch] text-sm leading-relaxed text-fg/70'>
						{current.blurb}
					</p>

					<dl style={{ '--i': 3 } as React.CSSProperties} className='rise mt-6 grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10'>
						<div>
							<dt className='kicker'>Maestría</dt>
							<dd className='text-2xl leading-tight font-bold tabular-nums'>{formatNumber(current.points)}</dd>
						</div>
						<div>
							<dt className='kicker'>Nivel</dt>
							<dd className='text-2xl leading-tight font-bold tabular-nums'>{current.level}</dd>
						</div>
						<div>
							<dt className='kicker'>De mi top {mains.length}</dt>
							<dd className='text-2xl leading-tight font-bold tabular-nums'>{share}%</dd>
						</div>
						<div>
							<dt className='kicker'>Con {current.owner}</dt>
							<dd className='text-2xl leading-tight font-bold' suppressHydrationWarning>
								{timeAgo(current.lastPlayed)}
							</dd>
						</div>
					</dl>
				</div>

				<div role='tablist' aria-label='Campeones más jugados' className='flex gap-2 overflow-x-auto pb-1'>
					{mains.map((main, i) => {
						const selected = i === active;
						return (
							<button
								key={main.champion}
								type='button'
								role='tab'
								aria-selected={selected}
								onClick={() => setActive(i)}
								className={`group relative flex min-w-44 items-center gap-3 overflow-hidden rounded-lg border p-2 text-left backdrop-blur-md transition-[flex-grow,border-color,background-color] duration-500 ease-out-expo ${
									selected
										? 'flex-[1.6] border-accent-hi/70 bg-panel-solid/90'
										: 'flex-1 border-line bg-panel-solid/55 hover:border-line-strong hover:bg-panel-solid/80'
								}`}
							>
								<span className='display w-5 text-center text-lg font-black text-muted tabular-nums'>{i + 1}</span>
								<GameIcon
									src={championIcon(version, main.champion)}
									alt=''
									eager
									className={`size-11 rounded-md transition-[filter] duration-500 ${selected ? '' : 'grayscale group-hover:grayscale-0'}`}
								/>
								<span className='min-w-0 flex-1'>
									<span className='block truncate text-sm font-bold'>{main.name}</span>
									<span className='block text-xs text-muted tabular-nums'>{formatCompact(main.points)} pts</span>
								</span>
								{selected && mains.length > 1 && (
									<span
										aria-hidden
										className='showcase-timer absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent-hi'
										onAnimationEnd={() => setActive((i + 1) % mains.length)}
									/>
								)}
							</button>
						);
					})}
				</div>
			</div>
		</div>
	);
}
