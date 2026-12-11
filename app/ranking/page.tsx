import { TrendDownIcon, TrendUpIcon, TrophyIcon } from '@phosphor-icons/react/dist/ssr';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Ambient } from '@/components/ambient';
import { GameIcon } from '@/components/game-icon';
import { StateMessage } from '@/components/profile/state-message';
import { tierCrest } from '@/lib/assets';
import { getWatched, type WatchedPlayer, type WatchedRank } from '@/lib/bot';
import { rankValue } from '@/lib/compare';
import { tierLabel, winRate } from '@/lib/format';
import { getLpSeries, type LpPoint, type LpQueue } from '@/lib/lp';
import { REGIONS, profileHref } from '@/lib/regions';

export const metadata: Metadata = {
	title: 'Ranking',
	description: 'Tabla de posiciones de los jugadores que sigue niki-bot: rango, LP de la semana, récord y evolución del último mes.',
};

const QUEUES = {
	solo: { label: 'Solo/Duo', series: 'RANKED_SOLO_5x5' },
	flex: { label: 'Flex', series: 'RANKED_FLEX_SR' },
	tft: { label: 'TFT', series: 'RANKED_TFT' },
} as const satisfies Record<string, { label: string; series: LpQueue }>;

type QueueId = keyof typeof QUEUES;

const SORTS = { rango: 'Rango', semana: 'LP de la semana' } as const;
type SortId = keyof typeof SORTS;

const MONTH = 30 * 24 * 60 * 60 * 1000;

const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

interface Entry {
	player: WatchedPlayer;
	rank: WatchedRank;
	/** Registros de LP del ultimo mes; vacio si el bot no tiene historial. */
	month: LpPoint[];
	record: { wins: number; losses: number } | null;
}

function rankingHref(queue: QueueId, sort: SortId): string {
	const query = new URLSearchParams();
	if (queue !== 'solo') query.set('cola', queue);
	if (sort !== 'rango') query.set('orden', sort);
	const text = query.toString();
	return text ? `/ranking?${text}` : '/ranking';
}

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ cola?: string; orden?: string }> }) {
	const [{ cola, orden }, watched] = await Promise.all([searchParams, getWatched()]);
	const queue: QueueId = cola && cola in QUEUES ? (cola as QueueId) : 'solo';
	const sort: SortId = orden && orden in SORTS ? (orden as SortId) : 'rango';

	if (!watched || watched.length === 0) {
		return (
			<main className='mx-auto max-w-3xl px-4 py-16 sm:px-6'>
				<Ambient champion='Aatrox' />
				<StateMessage
					title='Ranking no disponible'
					detail='El ranking se arma con los jugadores que sigue niki-bot, y ahora no pudimos leer esa lista. Probá de nuevo en un rato.'
				/>
			</main>
		);
	}

	// La pestaña de TFT solo aparece si el bot informa ese rango para alguien.
	const queueIds = (Object.keys(QUEUES) as QueueId[]).filter((id) => id !== 'tft' || watched.some((player) => player.tft !== null));
	const now = Date.now();

	const ranked = watched.filter((player) => player[queue] !== null);
	const unranked = watched.filter((player) => player[queue] === null);
	// El historial sale del bot (un pedido por jugador, cacheado): no le cuesta nada a Riot.
	const entries: Entry[] = await Promise.all(
		ranked.map(async (player) => {
			const series = player.puuid ? ((await getLpSeries(player.puuid, QUEUES[queue].series)) ?? []) : [];
			const last = series.at(-1);
			return {
				player,
				rank: player[queue] as WatchedRank,
				month: series.filter((point) => point.at >= now - MONTH),
				record: last && last.wins !== null && last.losses !== null ? { wins: last.wins, losses: last.losses } : null,
			};
		}),
	);

	const byRank = (a: Entry, b: Entry) => rankValue(b.rank) - rankValue(a.rank);
	entries.sort(sort === 'semana' ? (a, b) => b.rank.weekDelta - a.rank.weekDelta || byRank(a, b) : byRank);

	const leader = [...entries].sort(byRank)[0];
	const climber = entries.reduce<Entry | undefined>((best, entry) => (entry.rank.weekDelta > (best?.rank.weekDelta ?? 0) ? entry : best), undefined);
	const faller = entries.reduce<Entry | undefined>((worst, entry) => (entry.rank.weekDelta < (worst?.rank.weekDelta ?? 0) ? entry : worst), undefined);

	const pill = (active: boolean) =>
		`rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${active ? 'bg-fg text-bg' : 'text-fg/70 hover:bg-fg/10 hover:text-fg'}`;

	return (
		<main className='mx-auto max-w-[1100px] px-4 py-10 sm:px-6 sm:py-14'>
			<Ambient champion='Aatrox' />
			<h1 className='rise display text-4xl font-black sm:text-6xl'>Ranking</h1>
			<p style={{ '--i': 1 } as React.CSSProperties} className='rise mt-3 max-w-[62ch] text-muted'>
				Los jugadores que sigue niki-bot en Discord. El LP de la semana y la evolución del mes salen del historial que guarda el bot.
			</p>

			<div style={{ '--i': 2 } as React.CSSProperties} className='rise mt-8 flex flex-wrap items-center gap-3'>
				<nav aria-label='Cola' className='flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-panel-solid/80 p-1 backdrop-blur-md'>
					{queueIds.map((id) => (
						<Link key={id} href={rankingHref(id, sort)} scroll={false} aria-current={id === queue ? 'page' : undefined} className={pill(id === queue)}>
							{QUEUES[id].label}
						</Link>
					))}
				</nav>
				<nav aria-label='Ordenar por' className='flex items-center gap-1 sm:ml-auto'>
					<span className='kicker mr-1'>Orden</span>
					{(Object.keys(SORTS) as SortId[]).map((id) => (
						<Link
							key={id}
							href={rankingHref(queue, id)}
							scroll={false}
							aria-current={id === sort ? 'true' : undefined}
							className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${id === sort ? 'bg-accent/25 text-accent-hi' : 'text-muted hover:bg-fg/10 hover:text-fg'}`}
						>
							{SORTS[id]}
						</Link>
					))}
				</nav>
			</div>

			{entries.length === 0 ? (
				<div className='mt-6'>
					<StateMessage title='Nadie clasificado' detail={`Ninguno de los jugadores seguidos tiene rango en ${QUEUES[queue].label}.`} />
				</div>
			) : (
				<>
					<div className='mt-6 grid gap-3 sm:grid-cols-3'>
						{leader && (
							<Highlight icon={<TrophyIcon size={18} weight='fill' />} label='Líder' tone='text-ember' entry={leader} value={tierLabel(leader.rank.tier, leader.rank.division)} />
						)}
						<Highlight
							icon={<TrendUpIcon size={18} weight='bold' />}
							label='Más subió esta semana'
							tone='text-win'
							entry={climber}
							value={climber ? `${signed(climber.rank.weekDelta)} LP` : ''}
						/>
						<Highlight
							icon={<TrendDownIcon size={18} weight='bold' />}
							label='Más bajó esta semana'
							tone='text-loss'
							entry={faller}
							value={faller ? `${signed(faller.rank.weekDelta)} LP` : ''}
						/>
					</div>

					<ol className='mt-3 grid gap-2'>
						{entries.map((entry, i) => (
							<Row key={`${entry.player.gameName}#${entry.player.tagLine}`} entry={entry} position={i + 1} tft={queue === 'tft'} />
						))}
					</ol>
				</>
			)}

			{unranked.length > 0 && (
				<section className='mt-8'>
					<h2 className='kicker'>Sin clasificar en {QUEUES[queue].label}</h2>
					<ul className='mt-2 flex flex-wrap gap-2'>
						{unranked.map((player) => (
							<li key={`${player.gameName}#${player.tagLine}`}>
								<PlayerName player={player} className='panel block px-3 py-1.5 text-sm' />
							</li>
						))}
					</ul>
				</section>
			)}
		</main>
	);
}

function PlayerName({ player, className = '', tft = false }: { player: WatchedPlayer; className?: string; tft?: boolean }) {
	const content = (
		<>
			<span className='font-semibold'>{player.gameName}</span>
			{player.tagLine && <span className='ml-1 text-xs font-medium text-muted'>#{player.tagLine}</span>}
		</>
	);
	if (!player.region) return <span className={className}>{content}</span>;
	const href = profileHref(player.region, player.gameName, player.tagLine);
	return (
		<Link href={tft ? `${href}?juego=tft` : href} prefetch={false} className={`transition-colors hover:text-accent-hi ${className}`}>
			{content}
		</Link>
	);
}

function Highlight({ icon, label, tone, entry, value }: { icon: React.ReactNode; label: string; tone: string; entry: Entry | undefined; value: string }) {
	return (
		<section className='panel p-4'>
			<h2 className={`kicker flex items-center gap-1.5 ${tone}`}>
				{icon}
				{label}
			</h2>
			{entry ? (
				<>
					<p className='mt-2 truncate text-xl leading-tight font-bold'>{entry.player.gameName}</p>
					<p className={`text-sm font-semibold tabular-nums ${tone}`}>{value}</p>
				</>
			) : (
				<p className='mt-2 text-sm text-muted'>Nadie esta semana.</p>
			)}
		</section>
	);
}

const SPARK_W = 120;
const SPARK_H = 32;

/** Evolucion del LP del ultimo mes. Con menos de dos registros no hay linea que dibujar. */
function Sparkline({ points }: { points: LpPoint[] }) {
	const first = points[0];
	const last = points.at(-1);
	if (!first || !last || points.length < 2) return <span className='text-xs text-muted'>Sin historial</span>;

	const min = Math.min(...points.map((p) => p.total));
	const span = Math.max(1, Math.max(...points.map((p) => p.total)) - min);
	const duration = Math.max(1, last.at - first.at);
	const path = points
		.map((p) => `${(((p.at - first.at) / duration) * SPARK_W).toFixed(1)},${(SPARK_H - 3 - ((p.total - min) / span) * (SPARK_H - 6)).toFixed(1)}`)
		.join(' ');
	const delta = last.total - first.total;

	return (
		<span className='flex items-center gap-2'>
			<svg viewBox={`0 0 ${SPARK_W} ${SPARK_H}`} className='h-8 w-[7.5rem]' role='img' aria-label={`LP del último mes: ${signed(delta)}`}>
				<polyline points={path} fill='none' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' className={delta >= 0 ? 'stroke-win' : 'stroke-loss'} />
			</svg>
			<span className={`w-10 text-xs font-bold tabular-nums ${delta > 0 ? 'text-win' : delta < 0 ? 'text-loss' : 'text-muted'}`}>{signed(delta)}</span>
		</span>
	);
}

function Row({ entry, position, tft }: { entry: Entry; position: number; tft: boolean }) {
	const { player, rank, record } = entry;
	return (
		<li className='panel flex flex-wrap items-center gap-x-5 gap-y-2 p-3 sm:px-4'>
			<span className={`w-7 text-center text-lg font-bold tabular-nums ${position === 1 ? 'text-ember' : 'text-muted'}`}>{position}</span>

			<div className='min-w-0 flex-1 basis-40'>
				<PlayerName player={player} tft={tft} className='block truncate text-base leading-tight' />
				{player.region && <p className='text-[11px] font-semibold text-muted'>{REGIONS[player.region].label}</p>}
			</div>

			<div className='flex w-44 items-center gap-2.5'>
				<GameIcon src={tierCrest(rank.tier)} alt='' className='size-9 bg-transparent object-contain' />
				<div>
					<p className='text-sm leading-tight font-bold'>{tierLabel(rank.tier, rank.division)}</p>
					<p className='text-xs text-muted tabular-nums'>{rank.lp} LP</p>
				</div>
			</div>

			<div className='w-20'>
				<p className={`text-sm font-bold tabular-nums ${rank.weekDelta > 0 ? 'text-win' : rank.weekDelta < 0 ? 'text-loss' : 'text-muted'}`}>
					{rank.weekDelta === 0 ? '0' : signed(rank.weekDelta)} LP
				</p>
				<p className='text-xs text-muted'>7 días</p>
			</div>

			<div className='w-24'>
				{record ? (
					<>
						<p className='text-sm font-bold tabular-nums'>{winRate(record.wins, record.losses)}%</p>
						<p className='text-xs tabular-nums'>
							<span className='text-win'>{record.wins}V</span> <span className='text-loss'>{record.losses}D</span>
						</p>
					</>
				) : (
					<p className='text-xs text-muted'>Sin récord</p>
				)}
			</div>

			<div className='w-[11rem]'>
				<Sparkline points={entry.month} />
			</div>
		</li>
	);
}
