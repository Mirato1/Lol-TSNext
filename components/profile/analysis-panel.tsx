import { TrendDownIcon, TrendUpIcon } from '@phosphor-icons/react/dist/ssr';
import type { Analysis, Aspect } from '@/lib/analysis';

const BASIS_TEXT = {
	ranked: 'tus últimas clasificatorias',
	mixed: 'tus últimas clasificatorias y normales',
	all: 'tus últimas partidas de cualquier modo (no había suficientes en la Grieta)',
} as const;

const SIZE = 390;
const CENTER = SIZE / 2;
const RADIUS = 104;

function point(index: number, total: number, value: number): [number, number] {
	const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
	const distance = (value / 100) * RADIUS;
	return [CENTER + Math.cos(angle) * distance, CENTER + Math.sin(angle) * distance];
}

const polygon = (points: [number, number][]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** Radar de aspectos. El anillo marcado es 50: el jugador promedio de tus partidas. */
function Radar({ aspects }: { aspects: Aspect[] }) {
	const total = aspects.length;
	return (
		<svg viewBox={`0 0 ${SIZE} ${SIZE}`} className='mx-auto w-full max-w-[22rem]' role='img' aria-label='Radar de aspectos del jugador'>
			{[25, 50, 75, 100].map((ring) => (
				<polygon
					key={ring}
					points={polygon(aspects.map((_, i) => point(i, total, ring)))}
					fill='none'
					strokeWidth={ring === 50 ? 1.5 : 1}
					strokeDasharray={ring === 50 ? '4 4' : undefined}
					className={ring === 50 ? 'stroke-fg/40' : 'stroke-fg/10'}
				/>
			))}
			{aspects.map((_, i) => {
				const [x, y] = point(i, total, 100);
				return <line key={i} x1={CENTER} y1={CENTER} x2={x} y2={y} className='stroke-fg/10' />;
			})}
			<polygon
				points={polygon(aspects.map((aspect, i) => point(i, total, Math.max(6, aspect.score))))}
				className='fill-accent/30 stroke-accent-hi'
				strokeWidth={2}
				strokeLinejoin='round'
			/>
			{aspects.map((aspect, i) => {
				const [x, y] = point(i, total, Math.max(6, aspect.score));
				const [lx, ly] = point(i, total, 132);
				return (
					<g key={aspect.id}>
						<circle cx={x} cy={y} r={3.5} className='fill-ember' />
						<text x={lx} y={ly} textAnchor='middle' dominantBaseline='middle' className='fill-fg text-[13px] font-semibold'>
							{aspect.label}
						</text>
						<text x={lx} y={ly + 15} textAnchor='middle' dominantBaseline='middle' className='fill-muted text-[12px] tabular-nums'>
							{aspect.score}
						</text>
					</g>
				);
			})}
		</svg>
	);
}

function AspectList({ title, aspects, kind }: { title: string; aspects: Aspect[]; kind: 'strength' | 'weakness' }) {
	const Icon = kind === 'strength' ? TrendUpIcon : TrendDownIcon;
	return (
		<section className='panel p-4'>
			<h3 className={`flex items-center gap-2 text-sm font-bold ${kind === 'strength' ? 'text-win' : 'text-loss'}`}>
				<Icon size={16} weight='bold' />
				{title}
			</h3>
			{aspects.length === 0 ? (
				<p className='mt-3 text-sm text-muted'>
					{kind === 'strength' ? 'Ningún aspecto se despega del promedio todavía.' : 'Nada queda por debajo del promedio del lobby.'}
				</p>
			) : (
				<ul className='mt-3 grid gap-4'>
					{aspects.map((aspect) => (
						<li key={aspect.id}>
							<p className='flex items-baseline justify-between gap-3'>
								<span className='font-semibold'>{aspect.label}</span>
								<span className='text-xs text-muted tabular-nums'>{aspect.detail}</span>
							</p>
							<p className='mt-1 text-sm leading-relaxed text-fg/75'>{kind === 'strength' ? aspect.praise : aspect.tip}</p>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

/** Vista de analisis: radar, fortalezas, aspectos a mejorar y patrones. */
export function AnalysisPanel({ analysis, basis }: { analysis: Analysis; basis: keyof typeof BASIS_TEXT }) {
	return (
		<div className='grid gap-3'>
			<div className='panel grid items-center gap-6 p-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]'>
				<Radar aspects={analysis.aspects} />
				<div>
					<p className='kicker'>Cómo se lee</p>
					<p className='mt-2 text-sm leading-relaxed text-fg/80'>
						Cada aspecto va de 0 a 100 y te compara con los otros nueve jugadores de tus mismas partidas. La línea punteada es 50, el
						jugador promedio de tu lobby. Por encima rendís mejor que ellos; por debajo, peor.
					</p>
					<p className='mt-3 text-sm leading-relaxed text-muted'>
						Calculado sobre {analysis.games} partidas: {BASIS_TEXT[basis]}. Es un puntaje propio de MiraTOP, no una métrica de Riot.
					</p>
					<dl className='mt-5 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3'>
						{analysis.patterns.map((pattern) => (
							<div key={pattern.label}>
								<dt className='kicker'>{pattern.label}</dt>
								<dd className='text-xl leading-tight font-bold tabular-nums'>{pattern.value}</dd>
								<dd className='text-xs text-muted'>{pattern.note}</dd>
							</div>
						))}
					</dl>
				</div>
			</div>

			<div className='grid gap-3 lg:grid-cols-2'>
				<AspectList title='Fortalezas' aspects={analysis.strengths} kind='strength' />
				<AspectList title='Para mejorar' aspects={analysis.weaknesses} kind='weakness' />
			</div>
		</div>
	);
}
