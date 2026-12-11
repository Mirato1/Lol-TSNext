'use client';

import { useState } from 'react';
import { tierLabel } from '@/lib/format';
import type { LpPoint } from '@/lib/lp';

const WIDTH = 288;
const HEIGHT = 96;
const PAD = 8;
const WEEK = 7 * 24 * 60 * 60 * 1000;

const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

// Zona horaria fija, igual que el agrupado por dia del historial.
const DATE = new Intl.DateTimeFormat('es-AR', {
	timeZone: 'America/Argentina/Buenos_Aires',
	day: 'numeric',
	month: 'short',
	hour: '2-digit',
	minute: '2-digit',
});

/** Evolucion del LP de una cola. Al pasar el mouse o tocar se lee el rango de ese momento. */
export function LpCard({ title, series }: { title: string; series: LpPoint[] }) {
	const [hovered, setHovered] = useState<number | null>(null);
	const last = series.at(-1);
	const first = series[0];
	if (!last || !first) return null;

	// Con un solo registro todavia no hay nada que graficar, pero conviene avisar que el seguimiento esta activo.
	if (series.length < 2) {
		return (
			<section className='panel p-4'>
				<h2 className='kicker'>LP en {title}</h2>
				<p className='mt-2 text-sm text-muted'>
					El bot ya registra esta cola ({tierLabel(last.tier, last.division)}, {last.lp} LP). El gráfico aparece cuando cambie el LP.
				</p>
			</section>
		);
	}

	const weekBase = [...series].reverse().find((point) => point.at <= last.at - WEEK) ?? first;
	const weekDelta = last.total - weekBase.total;
	const peak = series.reduce((best, point) => (point.total > best.total ? point : best), first);

	const min = Math.min(...series.map((p) => p.total));
	const max = Math.max(...series.map((p) => p.total));
	const span = Math.max(1, max - min);
	const duration = Math.max(1, last.at - first.at);
	const x = (point: LpPoint) => ((point.at - first.at) / duration) * WIDTH;
	const y = (point: LpPoint) => HEIGHT - PAD - ((point.total - min) / span) * (HEIGHT - PAD * 2);
	// Escalonado: el LP se mantiene hasta el siguiente registro.
	const line = series
		.map((point, i) => (i === 0 ? `M${x(point).toFixed(1)},${y(point).toFixed(1)}` : `H${x(point).toFixed(1)}V${y(point).toFixed(1)}`))
		.join('');

	// El punto vigente en la posicion del cursor es el ultimo registro a su izquierda.
	function track(event: React.PointerEvent<SVGSVGElement>) {
		const rect = event.currentTarget.getBoundingClientRect();
		const cursor = ((event.clientX - rect.left) / rect.width) * WIDTH;
		let index = 0;
		for (let i = 0; i < series.length; i++) {
			const point = series[i];
			if (point && x(point) <= cursor) index = i;
		}
		setHovered(index);
	}

	const active = hovered !== null ? series[hovered] : undefined;
	const shown = active ?? last;
	const previous = hovered !== null && hovered > 0 ? series[hovered - 1] : undefined;
	const step = active && previous ? active.total - previous.total : null;

	return (
		<section className='panel p-4'>
			<div className='flex items-baseline justify-between'>
				<h2 className='kicker'>LP en {title}</h2>
				<p className={`text-sm font-bold tabular-nums ${weekDelta > 0 ? 'text-win' : weekDelta < 0 ? 'text-loss' : 'text-muted'}`}>
					{signed(weekDelta)} LP <span className='text-xs font-medium text-muted'>en 7 días</span>
				</p>
			</div>

			{/* Lectura del punto elegido; sin cursor muestra el rango actual. */}
			<p className='mt-2 flex items-baseline justify-between gap-3 text-sm' aria-live='polite'>
				<span className='font-semibold'>
					{tierLabel(shown.tier, shown.division)} <span className='tabular-nums'>{shown.lp} LP</span>
					{step !== null && step !== 0 && (
						<span className={`ml-2 text-xs font-bold tabular-nums ${step > 0 ? 'text-win' : 'text-loss'}`}>{signed(step)}</span>
					)}
				</span>
				<span className='text-xs text-muted'>{active ? DATE.format(active.at) : 'Ahora'}</span>
			</p>

			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				className='mt-2 w-full cursor-crosshair touch-none'
				role='img'
				aria-label={`Evolución del LP en ${title}`}
				onPointerMove={track}
				onPointerDown={track}
				onPointerLeave={() => setHovered(null)}
			>
				<path d={`${line}V${HEIGHT}H0Z`} className='fill-accent/15' />
				<path d={line} fill='none' strokeWidth={2} strokeLinejoin='round' className='stroke-accent-hi' />
				{active && <line x1={x(active)} x2={x(active)} y1={0} y2={HEIGHT} strokeWidth={1} strokeDasharray='3 3' className='stroke-fg/40' />}
				<circle cx={x(shown)} cy={y(shown)} r={4} strokeWidth={2} className='fill-ember stroke-bg' />
			</svg>

			<p className='mt-2 flex justify-between text-xs text-muted'>
				<span>
					Pico: <span className='font-semibold text-fg'>{tierLabel(peak.tier, peak.division)}</span> {peak.lp} LP
				</span>
				<span>{Math.max(1, Math.round(duration / (24 * 60 * 60 * 1000)))} días</span>
			</p>
		</section>
	);
}
