'use client';

import { CaretDownIcon, CircleNotchIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { championIcon, positionIcon, runeIcon, spellIcon } from '@/lib/assets';
import { csPerMinute, formatCompact, formatDuration, kdaRatio, multikillLabel, timeAgo } from '@/lib/format';
import { profileHref, type RegionId } from '@/lib/regions';
import type { MatchPage, MatchSummary, PlayerLine, RuneTree } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';
import { Tooltip } from '../tooltip';
import { ItemIcon } from '../item-icon';
import { MatchDetail } from './match-detail';
import { useProfileMatches } from './profile-store';
import { StateMessage } from './state-message';

interface MatchHistoryProps {
	region: RegionId;
	puuid: string;
	version: string;
	/** Id de cola de Riot, o undefined para todas. */
	queue: number | undefined;
	initial: MatchPage;
	runeTrees: RuneTree[];
	/** Opciones del filtro de cola; cambiar de cola es una navegacion porque pide otras partidas a Riot. */
	queues: { label: string; href: string; active: boolean }[];
	/** LP ganado o perdido por dia (clave YYYY-MM-DD), si hay historial de LP para esta cola. */
	lpByDay?: Record<string, number>;
}

export function MatchHistory({ region, puuid, version, queue, initial, runeTrees, queues, lpByDay = {} }: MatchHistoryProps) {
	const [matches, setMatches] = useState(initial.matches);
	const [nextStart, setNextStart] = useState(initial.nextStart);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [champion, setChampion] = useState<string | null>(null);
	const [lane, setLane] = useState<string | null>(null);
	const { setMatches: share } = useProfileMatches();

	// La columna lateral arma sus resumenes con estas mismas partidas.
	useEffect(() => share(matches), [matches, share]);

	const champions = [...new Set(matches.map((m) => m.me.champion))];
	const lanes = POSITIONS.filter((position) => matches.some((m) => m.me.position === position));
	const shown = matches.filter((m) => (!champion || m.me.champion === champion) && (!lane || m.me.position === lane));

	async function loadMore() {
		if (nextStart === null || loading) return;
		setLoading(true);
		setError(null);
		try {
			const query = new URLSearchParams({ region, puuid, start: String(nextStart) });
			if (queue !== undefined) query.set('queue', String(queue));
			const res = await fetch(`/api/matches?${query}`);
			const body: unknown = await res.json();
			if (!res.ok) throw new Error((body as { error?: string }).error ?? 'No pudimos cargar más partidas.');
			const page = body as MatchPage;
			setMatches((current) => {
				const seen = new Set(current.map((m) => m.id));
				return [...current, ...page.matches.filter((m) => !seen.has(m.id))];
			});
			setNextStart(page.nextStart);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'No pudimos cargar más partidas.');
		} finally {
			setLoading(false);
		}
	}

	const filterButton = (active: boolean) =>
		`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
			active ? 'bg-accent/25 text-accent-hi' : 'text-fg/65 hover:bg-fg/10 hover:text-fg'
		}`;
	const divider = <span aria-hidden className='h-5 w-px shrink-0 bg-line-strong' />;
	// Sin colas (detalle de un campeon) puede no quedar ningun filtro que mostrar.
	const hasFilters = queues.length > 0 || lanes.length > 1 || champions.length > 1;

	return (
		<div className='grid grid-cols-1 gap-2'>
			{/* Todos los filtros en un solo lugar: cola, linea y campeon. */}
			{hasFilters && (
			<div className='panel flex items-center gap-3 overflow-x-auto px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
				{queues.length > 0 && (
				<nav aria-label='Filtrar por cola' className='flex items-center gap-0.5'>
					{queues.map((option) => (
						<Link
							key={option.label}
							href={option.href}
							scroll={false}
							aria-current={option.active ? 'page' : undefined}
							className={filterButton(option.active)}
						>
							{option.label}
						</Link>
					))}
				</nav>
				)}
				{lanes.length > 1 && (
					<>
						{queues.length > 0 && divider}
						<div role='group' aria-label='Filtrar por línea' className='flex items-center gap-0.5'>
							{lanes.map((position) => (
								<button
									key={position}
									type='button'
									aria-pressed={lane === position}
									aria-label={`Solo partidas en ${POSITION_NAMES[position]}`}
									title={POSITION_NAMES[position]}
									onClick={() => setLane(lane === position ? null : position)}
									className={`shrink-0 rounded-md p-1.5 transition-[opacity,background-color] ${
										lane === position ? 'bg-accent/30' : 'opacity-55 hover:bg-fg/10 hover:opacity-100'
									}`}
								>
									<GameIcon src={positionIcon(position)} alt='' className='size-4 bg-transparent' />
								</button>
							))}
						</div>
					</>
				)}
				{champions.length > 1 && (
					<>
						{(queues.length > 0 || lanes.length > 1) && divider}
						<div role='group' aria-label='Filtrar por campeón' className='flex items-center gap-1'>
							{champions.map((id) => (
								<button
									key={id}
									type='button'
									aria-pressed={champion === id}
									aria-label={`Solo partidas con ${id}`}
									title={id}
									onClick={() => setChampion(champion === id ? null : id)}
									className={`shrink-0 rounded-md p-0.5 ring-2 transition-[opacity,box-shadow] ${
										champion === id ? 'ring-accent-hi' : 'opacity-55 ring-transparent hover:opacity-100'
									}`}
								>
									<GameIcon src={championIcon(version, id)} alt='' className='size-6 rounded' />
								</button>
							))}
						</div>
					</>
				)}
				{(champion || lane) && (
					<button
						type='button'
						onClick={() => {
							setChampion(null);
							setLane(null);
						}}
						className='ml-auto shrink-0 px-2 text-xs font-semibold text-muted transition-colors hover:text-fg'
					>
						Limpiar
					</button>
				)}
			</div>
			)}

			{shown.length === 0 ? (
				<StateMessage title='Sin partidas' detail='No hay partidas recientes con estos filtros. Probá con otra cola o quitá un filtro.' />
			) : (
				<>
					<Summary matches={shown} version={version} />
			{groupByDay(shown).map((day) => {
				const played = day.matches.filter((m) => !m.remake);
				const won = played.filter((m) => m.me.win).length;
				const total = (pick: (m: MatchSummary) => number) => played.reduce((sum, m) => sum + pick(m), 0);
				const lp = lpByDay[day.key];
				return (
					<section key={day.key} className='grid grid-cols-1 gap-2'>
						<h3 className='mt-2 flex items-baseline gap-3 px-1 text-xs [text-shadow:0_1px_6px_rgb(0_0_0/0.9)]'>
							<span className='font-bold capitalize'>{day.label}</span>
							<span className='text-muted tabular-nums'>
								{day.matches.length} {day.matches.length === 1 ? 'partida' : 'partidas'} · <span className='text-win'>{won}V</span>{' '}
								<span className='text-loss'>{played.length - won}D</span>
								{played.length > 0 && (
									<>
										{' '}
										· {Math.round((won / played.length) * 100)}% · {kdaRatio(total((m) => m.me.kills), total((m) => m.me.deaths), total((m) => m.me.assists))} KDA
									</>
								)}
							</span>
							{lp !== undefined && lp !== 0 && (
								<span className={`font-bold tabular-nums ${lp > 0 ? 'text-win' : 'text-loss'}`}>
									{lp > 0 ? '+' : ''}
									{lp} LP
								</span>
							)}
						</h3>
						<ol className='grid grid-cols-1 gap-2'>
							{day.matches.map((match, i) => (
								<MatchCard key={match.id} match={match} region={region} version={version} runeTrees={runeTrees} index={i % 10} />
							))}
						</ol>
					</section>
				);
			})}
				</>
			)}
			{error && (
				<p role='alert' className='text-center text-sm font-medium text-accent-hi'>
					{error}
				</p>
			)}
			{nextStart !== null && (
				<button
					type='button'
					onClick={loadMore}
					disabled={loading}
					className='panel mt-1 flex h-11 items-center justify-center gap-2 text-xs font-bold tracking-widest uppercase transition-colors hover:border-accent/60 hover:text-accent-hi disabled:opacity-70'
				>
					{loading && <CircleNotchIcon size={15} weight='bold' className='animate-spin' />}
					{loading ? 'Cargando' : 'Cargar más partidas'}
				</button>
			)}
		</div>
	);
}

// Zona horaria fija para que el servidor y el navegador agrupen igual.
const DAY_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
const DAY_LABEL = new Intl.DateTimeFormat('es-AR', {
	timeZone: 'America/Argentina/Buenos_Aires',
	weekday: 'long',
	day: 'numeric',
	month: 'long',
});

/** Junta las partidas consecutivas del mismo dia. */
function groupByDay(matches: MatchSummary[]) {
	const days: { key: string; label: string; matches: MatchSummary[] }[] = [];
	for (const match of matches) {
		const key = DAY_KEY.format(match.endedAt);
		const last = days.at(-1);
		if (last && last.key === key) last.matches.push(match);
		else days.push({ key, label: DAY_LABEL.format(match.endedAt), matches: [match] });
	}
	return days;
}

const POSITIONS = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const;
const POSITION_NAMES: Record<string, string> = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Soporte' };

const teamDamage = (match: MatchSummary) =>
	Math.max(1, match.players.filter((p) => p.teamId === match.me.teamId).reduce((sum, p) => sum + p.damage, 0));

/** Resumen de las partidas cargadas, como en los trackers: record, KDA, rendimiento, roles y campeones. */
function Summary({ matches, version }: { matches: MatchSummary[]; version: string }) {
	const played = matches.filter((m) => !m.remake);
	const games = Math.max(1, played.length);
	const wins = played.filter((m) => m.me.win).length;
	const rate = Math.round((wins / games) * 100);
	const sum = (pick: (m: MatchSummary) => number) => played.reduce((total, m) => total + pick(m), 0);
	const kills = sum((m) => m.me.kills);
	const deaths = sum((m) => m.me.deaths);
	const assists = sum((m) => m.me.assists);

	const tiles = [
		{ label: 'Participación', value: `${Math.round((sum((m) => m.me.kp) / games) * 100)}%` },
		{ label: 'Daño del equipo', value: `${Math.round((sum((m) => m.me.damage / teamDamage(m)) / games) * 100)}%` },
		{ label: 'CS por minuto', value: (sum((m) => m.me.cs / Math.max(1, m.duration / 60)) / games).toFixed(1) },
		{ label: 'Visión', value: (sum((m) => m.me.vision) / games).toFixed(0) },
	];

	const byChampion = new Map<string, { games: number; wins: number; k: number; d: number; a: number }>();
	const byPosition = new Map<string, number>();
	for (const m of played) {
		const champ = byChampion.get(m.me.champion) ?? { games: 0, wins: 0, k: 0, d: 0, a: 0 };
		byChampion.set(m.me.champion, {
			games: champ.games + 1,
			wins: champ.wins + Number(m.me.win),
			k: champ.k + m.me.kills,
			d: champ.d + m.me.deaths,
			a: champ.a + m.me.assists,
		});
		if (m.me.position) byPosition.set(m.me.position, (byPosition.get(m.me.position) ?? 0) + 1);
	}
	const champions = [...byChampion.entries()].sort((a, b) => b[1].games - a[1].games).slice(0, 3);
	const positionGames = [...byPosition.values()].reduce((a, b) => a + b, 0);

	// Anillo de winrate: circunferencia de r=26.
	const ring = 2 * Math.PI * 26;

	return (
		<div className='panel grid gap-x-8 gap-y-5 p-4 lg:grid-cols-[auto_auto_minmax(0,1fr)]'>
			<div className='flex items-center gap-3'>
				<svg viewBox='0 0 64 64' className='size-[4.5rem] -rotate-90' aria-hidden>
					<circle cx='32' cy='32' r='26' fill='none' strokeWidth='7' className='stroke-loss/50' />
					<circle
						cx='32'
						cy='32'
						r='26'
						fill='none'
						strokeWidth='7'
						strokeLinecap='round'
						strokeDasharray={`${(ring * wins) / games} ${ring}`}
						className='stroke-win'
					/>
				</svg>
				<div>
					<p className='kicker'>Últimas {played.length}</p>
					<p className='text-3xl leading-tight font-bold tabular-nums'>{rate}%</p>
					<p className='text-xs tabular-nums'>
						<span className='text-win'>{wins}V</span> <span className='text-loss'>{played.length - wins}D</span>
					</p>
				</div>
				<div className='ml-2 border-l border-line pl-5'>
					<p className='kicker'>KDA</p>
					<p className='text-xl leading-tight font-bold tabular-nums'>{kdaRatio(kills, deaths, assists)}</p>
					<p className='text-xs tabular-nums text-muted'>
						{(kills / games).toFixed(1)} / <span className='text-accent-hi'>{(deaths / games).toFixed(1)}</span> / {(assists / games).toFixed(1)}
					</p>
				</div>
			</div>

			<dl className='grid grid-cols-2 gap-x-6 gap-y-2 self-center sm:grid-cols-4 lg:grid-cols-2'>
				{tiles.map((tile) => (
					<div key={tile.label}>
						<dt className='kicker'>{tile.label}</dt>
						<dd className='text-lg leading-tight font-bold tabular-nums'>{tile.value}</dd>
					</div>
				))}
			</dl>

			<div className='grid content-center gap-3'>
				<ul className='flex flex-wrap gap-x-5 gap-y-2'>
					{champions.map(([champion, stats]) => (
						<li key={champion} className='flex items-center gap-2'>
							<GameIcon src={championIcon(version, champion)} alt={champion} className='size-9 rounded-md' />
							<p className='text-xs leading-tight tabular-nums'>
								<span className='text-sm font-bold'>{Math.round((stats.wins / stats.games) * 100)}%</span>
								<span className='text-muted'>
									{' '}
									{stats.wins}V {stats.games - stats.wins}D
								</span>
								<br />
								<span className='text-muted'>{kdaRatio(stats.k, stats.d, stats.a)} KDA</span>
							</p>
						</li>
					))}
				</ul>
				{positionGames > 0 && (
					<ul className='flex gap-3' aria-label='Posiciones jugadas'>
						{POSITIONS.map((position) => {
							const share = (byPosition.get(position) ?? 0) / positionGames;
							return (
								<li key={position} title={`${POSITION_NAMES[position]}: ${Math.round(share * 100)}%`} className='flex items-center gap-1.5'>
									<GameIcon src={positionIcon(position)} alt={POSITION_NAMES[position] ?? ''} className={`size-4 bg-transparent ${share ? '' : 'opacity-30'}`} />
									<span className={`text-xs tabular-nums ${share ? 'font-semibold' : 'text-muted'}`}>{Math.round(share * 100)}%</span>
								</li>
							);
						})}
					</ul>
				)}
			</div>

		</div>
	);
}

/** Rival de linea: misma posicion en el otro equipo. No existe en modos sin posiciones (ARAM, Arena). */
function laneRival(match: MatchSummary): PlayerLine | undefined {
	const { me } = match;
	if (!me.position) return undefined;
	return match.players.find((p) => p.teamId !== me.teamId && p.position === me.position);
}

/** Etiquetas de desempeño: en que fue el mejor (o el peor) de los diez jugadores. */
function performanceTags(match: MatchSummary): { label: string; good: boolean }[] {
	if (match.remake) return [];
	const { me, players } = match;
	const tops = (pick: (p: PlayerLine) => number) => players.every((p) => pick(p) <= pick(me)) && pick(me) > 0;
	const tags: { label: string; good: boolean }[] = [];
	// De mas a menos importante: las primeras son las que quedan a la vista en la fila.
	if (tops((p) => p.damage)) tags.push({ label: 'Más daño', good: true });
	if (me.deaths === 0) tags.push({ label: 'Sin muertes', good: true });
	if (me.deaths >= 8 && players.every((p) => p.deaths <= me.deaths)) tags.push({ label: 'Más muertes', good: false });
	if (tops((p) => p.cs) && me.position !== 'UTILITY') tags.push({ label: 'Mejor farmeo', good: true });
	if (me.kp >= 0.75) tags.push({ label: 'KP alto', good: true });
	if (me.kp > 0 && me.kp < 0.3) tags.push({ label: 'Poca participación', good: false });
	if (tops((p) => p.gold)) tags.push({ label: 'Más oro', good: true });
	if (tops((p) => p.vision)) tags.push({ label: 'Mejor visión', good: true });
	return tags;
}

interface MatchCardProps {
	match: MatchSummary;
	region: RegionId;
	version: string;
	runeTrees: RuneTree[];
	index: number;
}

const TONES = {
	win: {
		bar: 'bg-win',
		tint: 'bg-[linear-gradient(90deg,rgb(240_176_106/0.13),transparent_42%)]',
		text: 'text-win',
		label: 'Victoria',
	},
	loss: {
		bar: 'bg-loss',
		tint: 'bg-[linear-gradient(90deg,rgb(194_65_75/0.16),transparent_42%)]',
		text: 'text-loss',
		label: 'Derrota',
	},
	remake: { bar: 'bg-muted', tint: '', text: 'text-muted', label: 'Remake' },
} as const;

function MatchCard({ match, region, version, runeTrees, index }: MatchCardProps) {
	const [open, setOpen] = useState(false);
	const reduceMotion = useReducedMotion();
	const { me } = match;
	const tone = TONES[match.remake ? 'remake' : me.win ? 'win' : 'loss'];
	const multikill = multikillLabel(match.multikill);
	const teams = [...new Set(match.players.map((p) => p.teamId))];
	// Como en OP.GG: MVP es el mejor del equipo ganador y ACE el mejor del perdedor.
	const bestOfTeam = match.players.filter((p) => p.teamId === me.teamId).every((p) => p.place >= me.place);
	const standing = bestOfTeam ? (me.win ? 'MVP' : 'ACE') : `${me.place}º`;
	const tags = performanceTags(match);
	const rival = laneRival(match);
	// Diferencia de oro contra el rival de linea al final de la partida.
	const rivalDiff = rival ? me.gold - rival.gold : null;
	// Insignias secundarias, de mas a menos importante (multikill, desempeño, primera sangre): entran las que caben y el resto queda en un "+N" con tooltip, para que la fila no crezca.
	const extras = [
		...(multikill ? [{ label: multikill, className: 'bg-accent text-white' }] : []),
		...tags.map((tag) => ({ label: tag.label, className: `border ${tag.good ? 'border-win/40 text-win' : 'border-loss/50 text-loss'}` })),
		...(me.firstBlood ? [{ label: 'Primera sangre', className: 'bg-fg/10 text-fg/80' }] : []),
	];
	// Entran las que quepan en el ancho de la columna (medido en caracteres); el chip del rival ya ocupa parte.
	let budget = rivalDiff !== null && Math.abs(rivalDiff) >= 500 ? 14 : 24;
	const visible = extras.filter((chip) => {
		if (chip.label.length > budget) return false;
		budget -= chip.label.length + 2;
		return true;
	});
	const hidden = extras.filter((chip) => !visible.includes(chip));
	const support = me.position === 'UTILITY';
	const minutes = Math.max(1, match.duration / 60);
	const damageShare = Math.round((me.damage / teamDamage(match)) * 100);

	return (
		<li style={{ '--i': index } as React.CSSProperties} className='rise panel min-w-0 overflow-hidden'>
			<div className={`flex items-stretch ${tone.tint}`}>
				<span aria-hidden className={`w-1 shrink-0 ${tone.bar}`} />

				<div className='grid min-w-0 flex-1 grid-cols-1 items-center gap-x-3 gap-y-3 p-3 lg:grid-cols-[92px_160px_272px_minmax(0,1fr)] wide:grid-cols-[92px_160px_272px_minmax(0,1fr)_172px]'>
					<div className='flex flex-wrap items-baseline gap-x-3 text-xs lg:block lg:space-y-0.5'>
						<p className={`text-sm font-bold ${tone.text}`}>
							{tone.label}
							{match.lp !== undefined && match.lp !== 0 && (
								<span className='ml-1.5 text-xs tabular-nums' title='Según el historial de LP del bot'>
									{match.lp > 0 ? '+' : ''}
									{match.lp} LP
								</span>
							)}
						</p>
						<p className='flex items-center gap-1.5 font-semibold'>
							{me.position && <GameIcon src={positionIcon(me.position)} alt={POSITION_NAMES[me.position] ?? ''} className='size-3.5 bg-transparent' />}
							{match.queue}
						</p>
						<p className='text-muted tabular-nums'>{formatDuration(match.duration)}</p>
						<p className='ml-auto text-muted lg:ml-0' suppressHydrationWarning>
							{timeAgo(match.endedAt)}
						</p>
					</div>

					<div className='flex shrink-0 items-center gap-1.5'>
						<div className='relative mr-1 shrink-0'>
							<GameIcon src={championIcon(version, me.champion)} alt={me.champion} className='size-14 rounded-md' />
							<span className='absolute -right-1 -bottom-1 rounded bg-bg px-1.5 text-[11px] leading-5 font-semibold tabular-nums'>
								{me.level}
							</span>
						</div>
						<div className='grid gap-1'>
							{me.spells.map((spell, i) => (
								<GameIcon key={i} src={spell && spellIcon(version, spell)} alt='' className='size-[1.625rem] rounded' />
							))}
						</div>
						<div className='grid gap-1'>
							<GameIcon src={me.keystone && runeIcon(me.keystone)} alt='' className='size-[1.625rem] rounded-full bg-black/50' />
							<GameIcon src={me.subStyle && runeIcon(me.subStyle)} alt='' className='size-[1.625rem] rounded-full bg-transparent p-1' />
						</div>
						{rival && (
							<Tooltip content={<span className='font-semibold'>Rival de línea: {rival.name || rival.champion}</span>}>
								<span className='ml-1 grid justify-items-center gap-0.5'>
									<span className='text-[10px] leading-none font-bold text-muted'>VS</span>
									<GameIcon src={championIcon(version, rival.champion)} alt={`Rival: ${rival.champion}`} className='size-7 rounded' />
								</span>
							</Tooltip>
						)}
					</div>

					<div className='flex items-center gap-3'>
						{/* Anchos fijos: asi KDA, estadisticas e items caen en la misma columna en todas las filas. */}
						<div className='lg:w-28 lg:shrink-0'>
							<p className='text-xl leading-tight font-bold whitespace-nowrap tabular-nums'>
								{me.kills}
								<span className='px-1 font-normal text-muted'>/</span>
								<span className='text-accent-hi'>{me.deaths}</span>
								<span className='px-1 font-normal text-muted'>/</span>
								{me.assists}
							</p>
							<p className='text-xs text-muted tabular-nums'>{kdaRatio(me.kills, me.deaths, me.assists)} KDA</p>
						</div>
						<div className='text-xs leading-relaxed whitespace-nowrap tabular-nums'>
							<p>
								<span className='font-semibold'>{Math.round(me.kp * 100)}%</span> <span className='text-muted'>KP</span>
							</p>
							{support ? (
								<p>
									<span className='font-semibold'>{me.vision}</span> <span className='text-muted'>visión ({(me.vision / minutes).toFixed(1)})</span>
								</p>
							) : (
								<p>
									<span className='font-semibold'>{me.cs}</span> <span className='text-muted'>CS ({csPerMinute(me.cs, match.duration)})</span>
								</p>
							)}
							<p>
								<span className='font-semibold'>{Math.round(me.damage / minutes)}</span> <span className='text-muted'>DPM ({damageShare}%)</span>
							</p>
						</div>
					</div>

					<div className='grid min-w-0 gap-2'>
						<div className='flex gap-1'>
							{me.items.map((item, i) => (
								<ItemIcon key={i} version={version} id={item} className={`size-7 lg:size-6 ${i === 6 ? 'ml-1 rounded-full' : 'rounded'}`} />
							))}
						</div>
						<ul className='flex flex-wrap gap-1 text-[11px] leading-5 font-bold whitespace-nowrap lg:flex-nowrap lg:overflow-hidden'>
							{!match.remake && (
								<li
									title='Puesto y nota de la partida. La nota va de 1 a 99 y 50 es el promedio de los diez jugadores.'
									className={`rounded px-1.5 ${
										standing === 'MVP' ? 'bg-ember text-bg' : standing === 'ACE' ? 'bg-accent text-white' : 'bg-fg/10 text-fg/80'
									}`}
								>
									{standing}

									<span className='ml-1 font-semibold opacity-75 tabular-nums'>{me.score}</span>
								</li>
							)}
							{rivalDiff !== null && Math.abs(rivalDiff) >= 500 && (
								<li>
									<Tooltip
										content={
											<span>
												Oro contra su rival de línea al final de la partida:{' '}
												<span className='font-bold'>
													{rivalDiff > 0 ? '+' : '-'}
													{formatCompact(Math.abs(rivalDiff))}
												</span>
											</span>
										}
									>
										<span className={`rounded border px-1.5 tabular-nums ${rivalDiff > 0 ? 'border-win/40 text-win' : 'border-loss/50 text-loss'}`}>
											vs {rivalDiff > 0 ? '+' : '-'}
											{formatCompact(Math.abs(rivalDiff))}
										</span>
									</Tooltip>
								</li>
							)}
							{visible.map((chip) => (
								<li key={chip.label} className={`rounded px-1.5 font-semibold ${chip.className}`}>
									{chip.label}
								</li>
							))}
							{hidden.length > 0 && (
								<li>
									<Tooltip
										content={
											<span className='grid gap-1'>
												{hidden.map((chip) => (
													<span key={chip.label} className='font-semibold'>
														{chip.label}
													</span>
												))}
											</span>
										}
									>
										<span className='rounded bg-fg/10 px-1.5 text-fg/80'>+{hidden.length}</span>
									</Tooltip>
								</li>
							)}
						</ul>
					</div>

					<div className='hidden grid-cols-2 gap-x-3 wide:grid'>
						{teams.map((teamId) => (
							<ul key={teamId} className='grid min-w-0 gap-0.5'>
								{match.players
									.filter((p) => p.teamId === teamId)
									.slice(0, 5)
									.map((player) => (
										<Roster key={player.puuid} player={player} isMe={player.puuid === me.puuid} region={region} version={version} />
									))}
							</ul>
						))}
					</div>
				</div>

				<button
					type='button'
					aria-expanded={open}
					aria-label={open ? 'Ocultar detalle de la partida' : 'Ver detalle y runas de la partida'}
					onClick={() => setOpen((value) => !value)}
					className='grid w-9 shrink-0 place-items-center border-l border-line text-muted transition-colors hover:bg-fg/5 hover:text-fg'
				>
					<CaretDownIcon size={15} weight='bold' className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
				</button>
			</div>

			{/* El detalle se despliega desde la tarjeta: la animacion muestra de donde sale. */}
			<AnimatePresence initial={false}>
				{open && (
					<motion.div
						initial={reduceMotion ? false : { height: 0, opacity: 0 }}
						animate={{ height: 'auto', opacity: 1 }}
						exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
						transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
						className='overflow-hidden'
					>
						<MatchDetail match={match} region={region} version={version} runeTrees={runeTrees} />
					</motion.div>
				)}
			</AnimatePresence>
		</li>
	);
}

function Roster({ player, isMe, region, version }: { player: PlayerLine; isMe: boolean; region: RegionId; version: string }) {
	return (
		<li className='flex min-w-0 items-center gap-1.5'>
			<GameIcon src={championIcon(version, player.champion)} alt={player.champion} className='size-4 rounded-sm' />
			{player.name ? (
				<Link
					href={profileHref(region, player.name, player.tag)}
					prefetch={false}
					className={`truncate text-xs transition-colors hover:text-accent-hi ${isMe ? 'font-bold text-fg' : 'text-muted'}`}
				>
					{player.name}
				</Link>
			) : (
				<span className='truncate text-xs text-muted'>Bot</span>
			)}
		</li>
	);
}
