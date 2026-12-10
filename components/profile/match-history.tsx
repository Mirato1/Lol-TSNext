'use client';

import { CaretDownIcon, CircleNotchIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';
import { championIcon, itemIcon, runeIcon, spellIcon } from '@/lib/assets';
import { csPerMinute, formatDuration, kdaRatio, multikillLabel, timeAgo } from '@/lib/format';
import { profileHref, type RegionId } from '@/lib/regions';
import type { MatchPage, MatchSummary, PlayerLine } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';
import { MatchDetail } from './match-detail';
import { StateMessage } from './state-message';

interface MatchHistoryProps {
	region: RegionId;
	puuid: string;
	version: string;
	/** Id de cola de Riot, o undefined para todas. */
	queue: number | undefined;
	initial: MatchPage;
}

export function MatchHistory({ region, puuid, version, queue, initial }: MatchHistoryProps) {
	const [matches, setMatches] = useState(initial.matches);
	const [nextStart, setNextStart] = useState(initial.nextStart);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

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

	if (matches.length === 0) {
		return <StateMessage title='Sin partidas' detail='No hay partidas recientes en esta cola. Probá con otro filtro.' />;
	}

	return (
		<div className='grid gap-2.5'>
			<Summary matches={matches} version={version} />
			<ol className='grid gap-2.5'>
				{matches.map((match, i) => (
					<MatchCard key={match.id} match={match} region={region} version={version} index={i % 10} />
				))}
			</ol>
			{error && (
				<p role='alert' className='text-center text-sm text-loss'>
					{error}
				</p>
			)}
			{nextStart !== null && (
				<button
					type='button'
					onClick={loadMore}
					disabled={loading}
					className='mt-1 flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface text-sm font-semibold transition-[border-color,scale] hover:border-accent active:scale-[0.99] disabled:opacity-70'
				>
					{loading && <CircleNotchIcon size={16} weight='bold' className='animate-spin' />}
					{loading ? 'Cargando' : 'Cargar más partidas'}
				</button>
			)}
		</div>
	);
}

/** Resumen de las partidas cargadas: record, KDA medio y campeones mas usados. */
function Summary({ matches, version }: { matches: MatchSummary[]; version: string }) {
	const played = matches.filter((m) => !m.remake);
	const wins = played.filter((m) => m.me.win).length;
	const totals = played.reduce(
		(acc, m) => ({ k: acc.k + m.me.kills, d: acc.d + m.me.deaths, a: acc.a + m.me.assists }),
		{ k: 0, d: 0, a: 0 },
	);
	const games = Math.max(1, played.length);
	const byChampion = new Map<string, { games: number; wins: number }>();
	for (const m of played) {
		const entry = byChampion.get(m.me.champion) ?? { games: 0, wins: 0 };
		byChampion.set(m.me.champion, { games: entry.games + 1, wins: entry.wins + Number(m.me.win) });
	}
	const top = [...byChampion.entries()].sort((a, b) => b[1].games - a[1].games).slice(0, 3);

	return (
		<div className='flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl border border-line bg-surface px-4 py-3'>
			<div>
				<p className='text-xs text-muted'>Últimas {played.length}</p>
				<p className='font-mono font-semibold'>
					<span className='text-win'>{wins}V</span> <span className='text-loss'>{played.length - wins}D</span>
					<span className='ml-2 text-fg'>{Math.round((wins / games) * 100)}%</span>
				</p>
			</div>
			<div>
				<p className='text-xs text-muted'>KDA medio</p>
				<p className='font-mono font-semibold'>
					{(totals.k / games).toFixed(1)} / <span className='text-loss'>{(totals.d / games).toFixed(1)}</span> /{' '}
					{(totals.a / games).toFixed(1)}
					<span className='ml-2 text-muted'>{kdaRatio(totals.k, totals.d, totals.a)}</span>
				</p>
			</div>
			<ul className='ml-auto flex gap-4'>
				{top.map(([champion, stats]) => (
					<li key={champion} className='flex items-center gap-2'>
						<GameIcon src={championIcon(version, champion)} alt={champion} className='size-8 rounded-md' />
						<p className='font-mono text-xs leading-tight'>
							<span className='font-semibold'>{Math.round((stats.wins / stats.games) * 100)}%</span>
							<br />
							<span className='text-muted'>
								{stats.wins}V {stats.games - stats.wins}D
							</span>
						</p>
					</li>
				))}
			</ul>
		</div>
	);
}

interface MatchCardProps {
	match: MatchSummary;
	region: RegionId;
	version: string;
	index: number;
}

function MatchCard({ match, region, version, index }: MatchCardProps) {
	const [open, setOpen] = useState(false);
	const reduceMotion = useReducedMotion();
	const { me } = match;
	const tone = match.remake ? 'remake' : me.win ? 'win' : 'loss';
	const styles = {
		win: { bar: 'bg-win', tint: 'bg-win/[0.07]', text: 'text-win', label: 'Victoria' },
		loss: { bar: 'bg-loss', tint: 'bg-loss/[0.07]', text: 'text-loss', label: 'Derrota' },
		remake: { bar: 'bg-muted', tint: 'bg-surface', text: 'text-muted', label: 'Remake' },
	}[tone];
	const multikill = multikillLabel(match.multikill);
	const teams = [...new Set(match.players.map((p) => p.teamId))];

	return (
		<li
			style={{ '--i': index } as React.CSSProperties}
			className={`rise overflow-hidden rounded-xl border border-line ${styles.tint}`}
		>
			<div className='flex items-stretch'>
				<span aria-hidden className={`w-1.5 shrink-0 ${styles.bar}`} />

				<div className='grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 p-3 sm:p-4 lg:grid-cols-[96px_auto_1fr_auto] wide:grid-cols-[96px_auto_1fr_auto_208px]'>
					<div className='col-span-2 flex items-baseline gap-x-3 text-xs lg:col-span-1 lg:block lg:space-y-0.5'>
						<p className={`text-sm font-semibold ${styles.text}`}>{styles.label}</p>
						<p className='font-medium'>{match.queue}</p>
						<p className='font-mono text-muted'>{formatDuration(match.duration)}</p>
						<p className='ml-auto text-muted lg:ml-0' suppressHydrationWarning>
							{timeAgo(match.endedAt)}
						</p>
					</div>

					<div className='flex shrink-0 items-center gap-2.5'>
						<div className='relative shrink-0'>
							<GameIcon src={championIcon(version, me.champion)} alt={me.champion} className='size-12 rounded-lg sm:size-14' />
							<span className='absolute -bottom-1 -right-1 rounded-md bg-bg px-1.5 font-mono text-[11px] leading-5'>{me.level}</span>
						</div>
						<div className='grid gap-1'>
							{me.spells.map((spell, i) => (
								<GameIcon key={i} src={spell && spellIcon(version, spell)} alt='' className='size-[1.375rem] rounded-md sm:size-6' />
							))}
						</div>
						<div className='grid gap-1'>
							<GameIcon src={me.keystone && runeIcon(me.keystone)} alt='' className='size-[1.375rem] rounded-full sm:size-6' />
							<GameIcon
								src={me.subStyle && runeIcon(me.subStyle)}
								alt=''
								className='size-[1.375rem] rounded-full bg-transparent p-0.5 sm:size-6'
							/>
						</div>
						<div className='ml-1.5'>
							<p className='font-mono text-lg font-semibold leading-tight tracking-tight'>
								{me.kills}
								<span className='px-0.5 font-normal text-muted'>/</span>
								<span className='text-loss'>{me.deaths}</span>
								<span className='px-0.5 font-normal text-muted'>/</span>
								{me.assists}
							</p>
							<p className='font-mono text-xs text-muted'>{kdaRatio(me.kills, me.deaths, me.assists)} KDA</p>
						</div>
					</div>

					<div className='text-right font-mono text-xs leading-relaxed whitespace-nowrap lg:text-left'>
						<p>
							<span className='font-semibold'>{Math.round(me.kp * 100)}%</span> <span className='text-muted'>KP</span>
						</p>
						<p>
							<span className='font-semibold'>{me.cs}</span>{' '}
							<span className='text-muted'>CS ({csPerMinute(me.cs, match.duration)})</span>
						</p>
						{multikill ? (
							<p>
								<span className='rounded-md bg-fg px-1.5 py-0.5 font-sans font-semibold text-bg'>{multikill}</span>
							</p>
						) : (
							<p>
								<span className='font-semibold'>{me.vision}</span> <span className='text-muted'>visión</span>
							</p>
						)}
					</div>

					<div className='col-span-2 flex gap-1 lg:col-span-1'>
						{me.items.map((item, i) => (
							<GameIcon
								key={i}
								src={item ? itemIcon(version, item) : null}
								alt=''
								className={`size-7 sm:size-8 ${i === 6 ? 'ml-1 rounded-full' : 'rounded-md'}`}
							/>
						))}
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
					aria-label={open ? 'Ocultar detalle de la partida' : 'Ver detalle de la partida'}
					onClick={() => setOpen((value) => !value)}
					className='grid w-10 shrink-0 place-items-end justify-center border-l border-line pb-3 text-muted transition-colors hover:bg-surface-2 hover:text-fg'
				>
					<CaretDownIcon size={16} weight='bold' className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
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
						<MatchDetail match={match} region={region} version={version} />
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
					className={`truncate text-xs hover:text-accent hover:underline ${isMe ? 'font-semibold text-fg' : 'text-muted'}`}
				>
					{player.name}
				</Link>
			) : (
				<span className='truncate text-xs text-muted'>Bot</span>
			)}
		</li>
	);
}
