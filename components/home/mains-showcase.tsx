'use client';

import Image from 'next/image';
import { useState } from 'react';
import { championIcon, championSplash } from '@/lib/assets';
import { formatNumber, timeAgo } from '@/lib/format';
import { GameIcon } from '../game-icon';

export interface MainChampion {
	champion: string;
	name: string;
	title: string;
	points: number;
	level: number;
	lastPlayed: number;
	owner: string;
}

/**
 * Vitrina de campeones, al estilo de la seleccion de campeon: el elegido ocupa todo el cuadro
 * y abajo esta la fila para cambiar. Avanza sola; se pausa al pasar el mouse o enfocar.
 * El avance usa la barra de progreso (animacion CSS), asi que con reduced motion queda quieta.
 */
export function MainsShowcase({ mains, version }: { mains: MainChampion[]; version: string }) {
	const [active, setActive] = useState(0);
	const current = mains[active] ?? mains[0];
	if (!current) return null;
	const top = Math.max(1, ...mains.map((m) => m.points));

	return (
		<div className='showcase group/stage relative isolate overflow-hidden rounded-xl border border-line'>
			{mains.map((main, i) => (
				<Image
					key={main.champion}
					src={championSplash(main.champion)}
					alt=''
					fill
					sizes='(min-width: 1400px) 1400px, 100vw'
					priority={i === 0}
					className={`-z-10 object-cover object-[50%_20%] transition-[opacity,scale] duration-[1400ms] ease-out-expo ${
						i === active ? 'scale-100 opacity-100' : 'scale-110 opacity-0'
					}`}
				/>
			))}
			<div aria-hidden className='absolute inset-0 -z-10 bg-[linear-gradient(90deg,var(--bg)_0%,rgb(9_8_10/0.78)_34%,transparent_70%),linear-gradient(0deg,var(--bg)_2%,transparent_45%)]' />

			<div className='flex min-h-[34rem] flex-col justify-end gap-8 p-5 sm:p-8 lg:min-h-[38rem]'>
				{/* La key reinicia la animacion de entrada al cambiar de campeon. */}
				<div key={current.champion} className='max-w-xl'>
					<p className='rise text-sm font-semibold tracking-wide text-ember capitalize'>{current.title}</p>
					<h3 style={{ '--i': 1 } as React.CSSProperties} className='rise display mt-1 text-6xl font-black sm:text-8xl'>
						{current.name}
					</h3>
					<dl style={{ '--i': 2 } as React.CSSProperties} className='rise mt-6 flex flex-wrap gap-x-10 gap-y-3'>
						<div>
							<dt className='kicker'>Maestría</dt>
							<dd className='text-2xl leading-tight font-bold tabular-nums'>{formatNumber(current.points)}</dd>
						</div>
						<div>
							<dt className='kicker'>Nivel</dt>
							<dd className='text-2xl leading-tight font-bold tabular-nums'>{current.level}</dd>
						</div>
						<div>
							<dt className='kicker'>Cuenta</dt>
							<dd className='text-2xl leading-tight font-bold'>{current.owner}</dd>
						</div>
						<div>
							<dt className='kicker'>Última vez</dt>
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
								className={`relative flex min-w-44 flex-1 items-center gap-3 overflow-hidden rounded-lg border p-2 text-left backdrop-blur-md transition-[border-color,background-color] duration-300 ${
									selected ? 'border-accent-hi/70 bg-panel-solid/85' : 'border-line bg-panel-solid/55 hover:border-line-strong hover:bg-panel-solid/80'
								}`}
							>
								<GameIcon src={championIcon(version, main.champion)} alt='' eager className='size-11 rounded-md' />
								<span className='min-w-0 flex-1'>
									<span className='block truncate text-sm font-bold'>{main.name}</span>
									{/* Barra de maestria relativa al campeon mas jugado. */}
									<span className='mt-1.5 block h-1 overflow-hidden rounded-full bg-fg/10'>
										<span className='block h-full rounded-full bg-ember/80' style={{ width: `${(main.points / top) * 100}%` }} />
									</span>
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
