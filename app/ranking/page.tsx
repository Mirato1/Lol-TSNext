import { ArrowDownIcon, ArrowUpIcon, FireIcon, GameControllerIcon, SnowflakeIcon, TrendDownIcon, TrendUpIcon } from '@phosphor-icons/react/dist/ssr';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Ambient } from '@/components/ambient';
import { GameIcon } from '@/components/game-icon';
import { HeroScene } from '@/components/home/hero-scene';
import { StateMessage } from '@/components/profile/state-message';
import { championSplash, profileIcon, tierCrest } from '@/lib/assets';
import { getWatched, type WatchedPlayer, type WatchedRank } from '@/lib/bot';
import { divisionStep, rankValue } from '@/lib/compare';
import { tierLabel, winRate } from '@/lib/format';
import { getLpSeries, type LpPoint, type LpQueue } from '@/lib/lp';
import { REGIONS, profileHref } from '@/lib/regions';
import { getAccount, getMasteries, getSummoner } from '@/lib/riot/api';
import { getVersion } from '@/lib/riot/ddragon';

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

const DAY = 24 * 60 * 60 * 1000;
const PODIUM = 3;

/** Color de cada tier, tomado de su emblema: tiñe la fila para que la tabla se lea como una escalera. */
const TIER_COLORS: Record<string, string> = {
	IRON: '#7d726c',
	BRONZE: '#b0764c',
	SILVER: '#9fb0bb',
	GOLD: '#e3a13c',
	PLATINUM: '#3db9cf',
	EMERALD: '#2fc26e',
	DIAMOND: '#8f7cff',
	MASTER: '#c665f2',
	GRANDMASTER: '#e5534b',
	CHALLENGER: '#f4d68a',
};

const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;

interface Badge {
	label: string;
	tone: 'good' | 'bad' | 'neutral';
	icon: React.ReactNode;
}

interface Entry {
	player: WatchedPlayer;
	rank: WatchedRank;
	/** Registros de LP del ultimo mes; vacio si el bot no tiene historial. */
	month: LpPoint[];
	record: { wins: number; losses: number } | null;
	/** Icono de invocador; null si Riot no respondio. */
	iconId: number | null;
	/** Campeon con mas maestria, solo para el podio. */
	main: string | null;
	/** Victorias (positivo) o derrotas (negativo) seguidas, segun el historial del bot. */
	streak: number;
	/** Escalones de division subidos (o bajados) en los ultimos 7 dias. */
	steps: number;
	badges: Badge[];
	/** Cuanto le falta para alcanzar al que tiene arriba en el orden por rango. */
	gap: { lp: number; name: string } | null;
}

/** Racha actual: recorre el record acumulado hacia atras mientras solo sume victorias o solo derrotas. */
function currentStreak(series: LpPoint[]): number {
	let streak = 0;
	for (let i = series.length - 1; i > 0; i--) {
		const point = series[i];
		const previous = series[i - 1];
		if (!point || !previous || point.wins === null || point.losses === null || previous.wins === null || previous.losses === null) break;
		const wins = point.wins - previous.wins;
		const losses = point.losses - previous.losses;
		if (wins === 0 && losses === 0) continue;
		if (wins > 0 && losses === 0 && streak >= 0) streak += wins;
		else if (losses > 0 && wins === 0 && streak <= 0) streak -= losses;
		else break;
	}
	return streak;
}

function rankingHref(queue: QueueId, sort: SortId): string {
	const query = new URLSearchParams();
	if (queue !== 'solo') query.set('cola', queue);
	if (sort !== 'rango') query.set('orden', sort);
	const text = query.toString();
	return text ? `/ranking?${text}` : '/ranking';
}

/** Icono y campeon principal desde Riot. El PUUID se resuelve aca porque el del bot puede venir de otra key. */
async function riotExtras(player: WatchedPlayer): Promise<{ iconId: number | null; main: string | null }> {
	if (!player.region || !player.tagLine) return { iconId: null, main: null };
	try {
		const { puuid } = await getAccount(player.region, player.gameName, player.tagLine);
		const [summoner, masteries] = await Promise.all([
			getSummoner(player.region, puuid),
			getMasteries(player.region, puuid, 1).catch(() => []),
		]);
		return { iconId: summoner.profileIconId, main: masteries[0]?.champion ?? null };
	} catch {
		return { iconId: null, main: null };
	}
}

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ cola?: string; orden?: string }> }) {
	const [{ cola, orden }, watched, version] = await Promise.all([searchParams, getWatched(), getVersion()]);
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
	const entries: Entry[] = await Promise.all(
		ranked.map(async (player) => {
			const rank = player[queue] as WatchedRank;
			// El historial sale del bot (cacheado) y no le cuesta nada a Riot; el icono si, un pedido por jugador.
			const [series, extras] = await Promise.all([
				player.puuid ? getLpSeries(player.puuid, QUEUES[queue].series).then((points) => points ?? []) : [],
				riotExtras(player),
			]);
			const last = series.at(-1);
			const weekBase = series.findLast((point) => point.at <= now - 7 * DAY);
			return {
				player,
				rank,
				month: series.filter((point) => point.at >= now - 30 * DAY),
				record: last && last.wins !== null && last.losses !== null ? { wins: last.wins, losses: last.losses } : null,
				...extras,
				streak: currentStreak(series),
				steps: weekBase ? divisionStep(rank) - divisionStep(weekBase) : 0,
				badges: [],
				gap: null,
			};
		}),
	);

	const byRank = (a: Entry, b: Entry) => rankValue(b.rank) - rankValue(a.rank);
	const ladder = [...entries].sort(byRank);
	ladder.forEach((entry, i) => {
		const above = ladder[i - 1];
		if (above) entry.gap = { lp: rankValue(above.rank) - rankValue(entry.rank), name: above.player.gameName };
	});

	// Insignias: lo que hace unico a cada uno esta semana.
	const climber = entries.reduce<Entry | undefined>((best, entry) => (entry.rank.weekDelta > (best?.rank.weekDelta ?? 0) ? entry : best), undefined);
	const faller = entries.reduce<Entry | undefined>((worst, entry) => (entry.rank.weekDelta < (worst?.rank.weekDelta ?? 0) ? entry : worst), undefined);
	const grinder = entries.reduce<Entry | undefined>((most, entry) => {
		const games = entry.record ? entry.record.wins + entry.record.losses : 0;
		const top = most?.record ? most.record.wins + most.record.losses : 0;
		return games > top ? entry : most;
	}, undefined);
	for (const entry of entries) {
		if (entry.steps > 0) entry.badges.push({ label: 'Ascendió esta semana', tone: 'good', icon: <ArrowUpIcon size={11} weight='bold' /> });
		if (entry.steps < 0) entry.badges.push({ label: 'Descendió esta semana', tone: 'bad', icon: <ArrowDownIcon size={11} weight='bold' /> });
		if (entry.streak >= 3) entry.badges.push({ label: `${entry.streak} victorias seguidas`, tone: 'good', icon: <FireIcon size={11} weight='fill' /> });
		if (entry.streak <= -3) entry.badges.push({ label: `${-entry.streak} derrotas seguidas`, tone: 'bad', icon: <SnowflakeIcon size={11} weight='bold' /> });
		if (entry === climber) entry.badges.push({ label: 'Mayor subida de la semana', tone: 'good', icon: <TrendUpIcon size={11} weight='bold' /> });
		if (entry === faller) entry.badges.push({ label: 'Mayor caída de la semana', tone: 'bad', icon: <TrendDownIcon size={11} weight='bold' /> });
		if (entry === grinder && entries.length > 1) entry.badges.push({ label: 'Más partidas jugadas', tone: 'neutral', icon: <GameControllerIcon size={11} weight='fill' /> });
	}

	const sorted = sort === 'semana' ? [...entries].sort((a, b) => b.rank.weekDelta - a.rank.weekDelta || byRank(a, b)) : ladder;
	const podium = sorted.slice(0, PODIUM);
	const rest = sorted.slice(PODIUM);
	const tft = queue === 'tft';

	const pill = (active: boolean) =>
		`rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${active ? 'bg-fg text-bg' : 'text-fg/70 hover:bg-fg/10 hover:text-fg'}`;

	return (
		<main className='mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-14'>
			<Ambient champion={ladder[0]?.main ?? 'Aatrox'} />
			<h1 className='rise display text-5xl font-black sm:text-7xl'>
				Ranking<span className='text-accent-hi'>.</span>
			</h1>
			<p style={{ '--i': 1 } as React.CSSProperties} className='rise mt-3 max-w-[62ch] text-fg/75'>
				La escalera de los que sigue niki-bot en Discord. A ver quién sube y quién se cae esta semana.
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
					{/* Podio: en escritorio el primero va al centro y mas alto; en pantallas chicas, en orden. */}
					<ol className='mt-8 grid gap-3 md:grid-cols-3 md:items-end'>
						{podium.map((entry, i) => (
							<PodiumCard key={`${entry.player.gameName}#${entry.player.tagLine}`} entry={entry} position={i + 1} version={version} tft={tft} byRank={sort === 'rango'} />
						))}
					</ol>

					{rest.length > 0 && (
						<ol className='mt-3 grid gap-2'>
							{rest.map((entry, i) => (
								<Row key={`${entry.player.gameName}#${entry.player.tagLine}`} entry={entry} position={i + PODIUM + 1} version={version} tft={tft} byRank={sort === 'rango'} />
							))}
						</ol>
					)}
				</>
			)}

			{unranked.length > 0 && (
				<section className='mt-10'>
					<h2 className='kicker'>Todavía sin rango en {QUEUES[queue].label}</h2>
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
			<span className='font-bold'>{player.gameName}</span>
			{player.tagLine && <span className='ml-1 text-[0.7em] font-medium text-muted'>#{player.tagLine}</span>}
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

const BADGE_TONES = { good: 'border-win/40 text-win', bad: 'border-loss/50 text-loss', neutral: 'border-line-strong text-fg/75' } as const;

function Badges({ badges, className = '' }: { badges: Badge[]; className?: string }) {
	if (badges.length === 0) return null;
	return (
		<ul className={`flex flex-wrap gap-1 ${className}`}>
			{badges.map((badge) => (
				<li key={badge.label} className={`flex items-center gap-1 rounded border px-1.5 text-[11px] leading-5 font-semibold whitespace-nowrap ${BADGE_TONES[badge.tone]}`}>
					{badge.icon}
					{badge.label}
				</li>
			))}
		</ul>
	);
}

/** Record de la temporada: winrate y una barra partida en victorias y derrotas. */
function RecordBar({ record, className = '' }: { record: Entry['record']; className?: string }) {
	if (!record) return null;
	const games = Math.max(1, record.wins + record.losses);
	return (
		<div className={className}>
			<p className='flex items-baseline justify-between gap-3 text-xs tabular-nums'>
				<span className='text-sm font-bold'>{winRate(record.wins, record.losses)}%</span>
				<span>
					<span className='text-win'>{record.wins}V</span> <span className='text-loss'>{record.losses}D</span>
				</span>
			</p>
			<div className='mt-1 flex h-1 gap-0.5 overflow-hidden rounded-full'>
				<div className='bg-win' style={{ width: `${(record.wins / games) * 100}%` }} />
				<div className='flex-1 bg-loss/70' />
			</div>
		</div>
	);
}

const SPARK_W = 120;
const SPARK_H = 32;

/** Evolucion del LP del ultimo mes. Con menos de dos registros no dibuja nada. */
function Sparkline({ points, className = 'h-8 w-[7.5rem]' }: { points: LpPoint[]; className?: string }) {
	const first = points[0];
	const last = points.at(-1);
	if (!first || !last || points.length < 2) return null;

	const min = Math.min(...points.map((p) => p.total));
	const span = Math.max(1, Math.max(...points.map((p) => p.total)) - min);
	const duration = Math.max(1, last.at - first.at);
	const path = points
		.map((p) => `${(((p.at - first.at) / duration) * SPARK_W).toFixed(1)},${(SPARK_H - 3 - ((p.total - min) / span) * (SPARK_H - 6)).toFixed(1)}`)
		.join(' ');
	const delta = last.total - first.total;

	return (
		<span className='flex items-center gap-2' title='LP del último mes'>
			<svg viewBox={`0 0 ${SPARK_W} ${SPARK_H}`} preserveAspectRatio='none' className={className} role='img' aria-label={`LP del último mes: ${signed(delta)}`}>
				<polyline points={path} fill='none' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' vectorEffect='non-scaling-stroke' className={delta >= 0 ? 'stroke-win' : 'stroke-loss'} />
			</svg>
			<span className={`text-xs font-bold whitespace-nowrap tabular-nums ${delta > 0 ? 'text-win' : delta < 0 ? 'text-loss' : 'text-muted'}`}>
				{signed(delta)} <span className='font-medium text-muted'>mes</span>
			</span>
		</span>
	);
}

function WeekDelta({ delta }: { delta: number }) {
	if (delta === 0) return null;
	return (
		<span className={`text-sm font-bold whitespace-nowrap tabular-nums ${delta > 0 ? 'text-win' : 'text-loss'}`}>
			{signed(delta)} LP <span className='text-xs font-medium text-muted'>7 días</span>
		</span>
	);
}

const gapText = (entry: Entry) => (entry.gap && entry.gap.lp > 0 ? `A ${entry.gap.lp} LP de ${entry.gap.name}` : null);

interface PlaceProps {
	entry: Entry;
	position: number;
	version: string;
	tft: boolean;
	/** La lista esta ordenada por rango: solo asi tiene sentido mostrar la distancia al de arriba. */
	byRank: boolean;
}

const PODIUM_STYLES = [
	{ order: 'md:order-2', height: 'md:min-h-[25rem]', number: 'text-ember', ring: 'ring-ember' },
	{ order: 'md:order-1', height: 'md:min-h-[22rem]', number: 'text-fg/80', ring: 'ring-fg/50' },
	{ order: 'md:order-3', height: 'md:min-h-[20.5rem]', number: 'text-[#c98a5e]', ring: 'ring-[#c98a5e]/70' },
] as const;

function PodiumCard({ entry, position, version, tft, byRank }: PlaceProps) {
	const { player, rank } = entry;
	const style = PODIUM_STYLES[position - 1] ?? PODIUM_STYLES[2];
	const tier = TIER_COLORS[rank.tier] ?? 'var(--muted)';
	const gap = byRank ? gapText(entry) : null;

	return (
		<li
			style={{ '--i': position + 2, '--tier': tier } as React.CSSProperties}
			className={`rise panel relative isolate flex flex-col justify-end overflow-hidden border-t-2 border-t-(--tier) p-4 sm:p-5 ${style.order} ${style.height}`}
		>
			{/*
			  Arte del campeon principal, fundido hacia abajo para que el texto se lea. Encima de la imagen
			  corre el mismo shader del home (calor, brasas, paralaje); sin WebGL queda la imagen quieta.
			*/}
			{entry.main && (
				<div aria-hidden className='absolute inset-0 -z-10 opacity-75 [mask-image:linear-gradient(to_bottom,black_18%,transparent_68%)]'>
					<Image src={championSplash(entry.main)} alt='' fill sizes='(min-width: 768px) 400px, 100vw' className='object-cover object-[center_15%]' />
					<HeroScene src={championSplash(entry.main)} variant='card' />
				</div>
			)}
			<span aria-hidden className={`display absolute top-3 right-4 text-7xl font-black opacity-90 [text-shadow:0_2px_20px_rgb(0_0_0/0.8)] ${style.number}`}>
				{position}
			</span>

			<div className='mt-16 flex items-center gap-3 md:mt-0'>
				<GameIcon src={entry.iconId !== null ? profileIcon(version, entry.iconId) : null} alt='' eager className={`size-14 rounded-lg ring-2 ${style.ring}`} />
				<div className='min-w-0'>
					<PlayerName player={player} tft={tft} className='block truncate text-2xl leading-tight' />
					<p className='text-xs font-semibold text-muted'>
						{player.region ? REGIONS[player.region].label : ''}
						{gap && <span className='font-medium'> · {gap}</span>}
					</p>
				</div>
			</div>

			<div className='mt-4 flex items-center gap-3'>
				<GameIcon src={tierCrest(rank.tier)} alt='' eager className='size-14 bg-transparent object-contain' />
				<div className='min-w-0 flex-1'>
					<p className='text-xl leading-tight font-bold text-(--tier)'>{tierLabel(rank.tier, rank.division)}</p>
					<p className='text-sm text-fg/80 tabular-nums'>{rank.lp} LP</p>
				</div>
				<WeekDelta delta={rank.weekDelta} />
			</div>

			<RecordBar record={entry.record} className='mt-4' />
			{entry.month.length >= 2 && (
				<div className='mt-3'>
					<Sparkline points={entry.month} className='h-8 min-w-0 flex-1' />
				</div>
			)}
			<Badges badges={entry.badges} className='mt-3' />
		</li>
	);
}

function Row({ entry, position, version, tft, byRank }: PlaceProps) {
	const { player, rank } = entry;
	const tier = TIER_COLORS[rank.tier] ?? 'var(--muted)';
	const gap = byRank ? gapText(entry) : null;
	const hasTrend = rank.weekDelta !== 0 || entry.month.length >= 2;

	return (
		<li
			style={{ '--tier': tier } as React.CSSProperties}
			className='panel relative flex flex-wrap items-center gap-x-5 gap-y-3 overflow-hidden border-l-2 border-l-(--tier) bg-[linear-gradient(90deg,color-mix(in_srgb,var(--tier)_10%,transparent),transparent_38%)] p-3 sm:px-4'
		>
			<span className='w-7 text-center text-xl font-black text-fg/60 tabular-nums'>{position}</span>
			<GameIcon src={entry.iconId !== null ? profileIcon(version, entry.iconId) : null} alt='' className='size-10 rounded-md ring-1 ring-line-strong' />

			<div className='min-w-0 flex-1 basis-44'>
				<PlayerName player={player} tft={tft} className='block truncate text-base leading-tight' />
				<p className='truncate text-[11px] font-semibold text-muted'>
					{player.region ? REGIONS[player.region].label : ''}
					{gap && <span className='font-medium'> · {gap}</span>}
				</p>
				<Badges badges={entry.badges} className='mt-1.5' />
			</div>

			<div className='flex w-40 items-center gap-2.5'>
				<GameIcon src={tierCrest(rank.tier)} alt='' className='size-10 bg-transparent object-contain' />
				<div>
					<p className='text-sm leading-tight font-bold text-(--tier)'>{tierLabel(rank.tier, rank.division)}</p>
					<p className='text-xs text-muted tabular-nums'>{rank.lp} LP</p>
				</div>
			</div>

			<RecordBar record={entry.record} className='w-32 sm:w-36' />

			{/* En escritorio la columna siempre ocupa su lugar, asi las filas quedan alineadas. */}
			<div className={`w-56 flex-col items-start gap-0.5 lg:flex ${hasTrend ? 'flex' : 'hidden'}`}>
				<WeekDelta delta={rank.weekDelta} />
				<Sparkline points={entry.month} className='h-6 w-24' />
			</div>
		</li>
	);
}
