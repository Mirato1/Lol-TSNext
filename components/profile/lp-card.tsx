import { tierLabel } from '@/lib/format';
import type { LpPoint } from '@/lib/lp';

const WIDTH = 288;
const HEIGHT = 84;
const WEEK = 7 * 24 * 60 * 60 * 1000;

const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

/** Evolucion del LP de una cola: grafico, cambio de los ultimos 7 dias y pico del periodo. */
export function LpCard({ title, series }: { title: string; series: LpPoint[] }) {
	const last = series.at(-1);
	const first = series[0];
	if (!last || !first || series.length < 2) return null;

	const now = last.at;
	const weekBase = [...series].reverse().find((point) => point.at <= now - WEEK) ?? first;
	const weekDelta = last.total - weekBase.total;
	const peak = series.reduce((best, point) => (point.total > best.total ? point : best), first);

	const min = Math.min(...series.map((p) => p.total));
	const max = Math.max(...series.map((p) => p.total));
	const span = Math.max(1, max - min);
	const duration = Math.max(1, last.at - first.at);
	const x = (point: LpPoint) => ((point.at - first.at) / duration) * WIDTH;
	const y = (point: LpPoint) => HEIGHT - 6 - ((point.total - min) / span) * (HEIGHT - 12);
	// Escalonado: el LP se mantiene hasta el siguiente registro.
	const line = series.map((point, i) => (i === 0 ? `M${x(point).toFixed(1)},${y(point).toFixed(1)}` : `H${x(point).toFixed(1)}V${y(point).toFixed(1)}`)).join('');

	return (
		<section className='panel p-4'>
			<div className='flex items-baseline justify-between'>
				<h2 className='kicker'>LP en {title}</h2>
				<p className={`text-sm font-bold tabular-nums ${weekDelta > 0 ? 'text-win' : weekDelta < 0 ? 'text-loss' : 'text-muted'}`}>
					{signed(weekDelta)} LP <span className='text-xs font-medium text-muted'>en 7 días</span>
				</p>
			</div>
			<svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className='mt-3 w-full' role='img' aria-label={`Evolución del LP en ${title}`}>
				<path d={`${line}V${HEIGHT}H0Z`} className='fill-accent/15' />
				<path d={line} fill='none' strokeWidth={2} strokeLinejoin='round' className='stroke-accent-hi' />
				<circle cx={x(last)} cy={y(last)} r={3.5} className='fill-ember' />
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
