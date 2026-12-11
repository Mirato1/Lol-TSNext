'use client';

import { CaretDownIcon, CircleNotchIcon, StarIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';
import { formatDuration, timeAgo } from '@/lib/format';
import { profileHref, type RegionId } from '@/lib/regions';
import type { TftMatchPage, TftMatchSummary, TftPlayer, TftTrait, TftUnit } from '@/lib/tft/types';
import { GameIcon } from '../game-icon';
import { StateMessage } from '../profile/state-message';
import { Tooltip } from '../tooltip';

const DDRAGON = 'https://ddragon.leagueoflegends.com/cdn';
const asset = (version: string, group: string, file: string | null) => (file ? `${DDRAGON}/${version}/img/${group}/${file}` : null);

// Colores del juego: costo de la unidad y nivel de la sinergia.
const COST_BORDER: Record<number, string> = { 1: 'border-[#8a8f98]', 2: 'border-[#2fa35a]', 3: 'border-[#3b82f6]', 4: 'border-[#a855f7]', 5: 'border-[#eab308]' };
const TRAIT_STYLE: Record<number, string> = {
	1: 'bg-[#8a5a44] text-white',
	2: 'bg-[#7d8b97] text-white',
	3: 'bg-[#c9952c] text-bg',
	4: 'bg-[linear-gradient(135deg,#f6c6ea,#a5d8ff,#fdf3b0)] text-bg',
};

interface TftHistoryProps {
	region: RegionId;
	puuid: string;
	version: string;
	initial: TftMatchPage;
}

export function TftHistory({ region, puuid, version, initial }: TftHistoryProps) {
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
			const res = await fetch(`/api/tft-matches?${query}`);
			const body: unknown = await res.json();
			if (!res.ok) throw new Error((body as { error?: string }).error ?? 'No pudimos cargar más partidas.');
			const page = body as TftMatchPage;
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

	if (matches.length === 0) return <StateMessage title='Sin partidas de TFT' detail='Este jugador no tiene partidas recientes de Teamfight Tactics.' />;

	return (
		<div className='grid grid-cols-1 gap-2'>
			<Summary matches={matches} />
			<ol className='grid grid-cols-1 gap-2'>
				{matches.map((match, i) => (
					<MatchCard key={match.id} match={match} region={region} version={version} index={i % 10} />
				))}
			</ol>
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

/** Color del puesto: primero destacado, top 4 como victoria, el resto como derrota. */
const placementTone = (placement: number) =>
	placement === 1 ? 'bg-ember text-bg' : placement <= 4 ? 'bg-win/25 text-win' : 'bg-loss/25 text-loss';

function Summary({ matches }: { matches: TftMatchSummary[] }) {
	const games = matches.length;
	const average = matches.reduce((sum, m) => sum + m.me.placement, 0) / games;
	const top4 = matches.filter((m) => m.me.placement <= 4).length;
	const firsts = matches.filter((m) => m.me.placement === 1).length;

	return (
		<div className='panel flex flex-wrap items-center gap-x-8 gap-y-4 p-4'>
			<div>
				<p className='kicker'>Últimas {games}</p>
				<p className='text-3xl leading-tight font-bold tabular-nums'>{average.toFixed(1)}</p>
				<p className='text-xs text-muted'>Puesto promedio</p>
			</div>
			<div>
				<p className='kicker'>Top 4</p>
				<p className='text-xl leading-tight font-bold tabular-nums'>{Math.round((top4 / games) * 100)}%</p>
				<p className='text-xs text-muted tabular-nums'>{top4} partidas</p>
			</div>
			<div>
				<p className='kicker'>Primeros puestos</p>
				<p className='text-xl leading-tight font-bold tabular-nums'>{firsts}</p>
				<p className='text-xs text-muted tabular-nums'>{Math.round((firsts / games) * 100)}%</p>
			</div>
			{/* Puesto de cada partida, de la mas nueva a la mas vieja. */}
			<ol aria-label='Puestos recientes' className='ml-auto flex flex-wrap gap-1'>
				{matches.slice(0, 20).map((m) => (
					<li key={m.id} className={`grid size-7 place-items-center rounded text-xs font-bold tabular-nums ${placementTone(m.me.placement)}`}>
						{m.me.placement}
					</li>
				))}
			</ol>
		</div>
	);
}

function Unit({ unit, version, size }: { unit: TftUnit; version: string; size: 'lg' | 'sm' }) {
	const large = size === 'lg';
	return (
		<Tooltip
			content={
				<>
					<span className='block text-sm font-bold text-ember'>
						{unit.name} <span className='text-fg/70'>{'★'.repeat(unit.stars)}</span>
					</span>
					<span className='block text-muted'>Costo {unit.cost}</span>
					{unit.items.map((item, i) => (
						<span key={i} className='block'>
							{item.name}
						</span>
					))}
				</>
			}
		>
			<span className='grid justify-items-center gap-0.5'>
				{large && (
					<span className='flex h-2.5 items-center text-ember' aria-label={`${unit.stars} estrellas`}>
						{Array.from({ length: unit.stars }, (_, i) => (
							<StarIcon key={i} size={9} weight='fill' />
						))}
					</span>
				)}
				<GameIcon
					src={asset(version, 'tft-champion', unit.icon)}
					alt={unit.name}
					className={`rounded border-2 ${COST_BORDER[unit.cost] ?? 'border-accent-hi'} ${large ? 'size-10' : 'size-6'}`}
				/>
				{large && (
					<span className='flex h-3.5 gap-px'>
						{unit.items.map((item, i) => (
							<GameIcon key={i} src={asset(version, 'tft-item', item.icon)} alt='' className='size-3.5 rounded-sm' />
						))}
					</span>
				)}
			</span>
		</Tooltip>
	);
}

function Traits({ traits, version }: { traits: TftTrait[]; version: string }) {
	return (
		<ul className='flex flex-wrap gap-1'>
			{traits.map((trait) => (
				<li key={trait.id}>
					<Tooltip content={<span className='font-semibold'>{trait.name}</span>}>
						<span className={`flex h-6 items-center gap-1 rounded-full pr-2 pl-1 text-[11px] font-bold tabular-nums ${TRAIT_STYLE[trait.style] ?? TRAIT_STYLE[1]}`}>
							<GameIcon src={asset(version, 'tft-trait', trait.icon)} alt={trait.name} className='size-4 bg-transparent brightness-0 invert' />
							{trait.units}
						</span>
					</Tooltip>
				</li>
			))}
		</ul>
	);
}

function MatchCard({ match, region, version, index }: { match: TftMatchSummary; region: RegionId; version: string; index: number }) {
	const [open, setOpen] = useState(false);
	const reduceMotion = useReducedMotion();
	const { me } = match;
	const top4 = me.placement <= 4;

	return (
		<li style={{ '--i': index } as React.CSSProperties} className='rise panel min-w-0 overflow-hidden'>
			<div
				className={`flex items-stretch ${
					top4 ? 'bg-[linear-gradient(90deg,rgb(240_176_106/0.13),transparent_42%)]' : 'bg-[linear-gradient(90deg,rgb(194_65_75/0.16),transparent_42%)]'
				}`}
			>
				<span aria-hidden className={`w-1 shrink-0 ${top4 ? 'bg-win' : 'bg-loss'}`} />

				<div className='grid min-w-0 flex-1 grid-cols-1 items-center gap-x-4 gap-y-3 p-3 lg:grid-cols-[112px_minmax(0,1fr)]'>
					<div className='flex flex-wrap items-center gap-x-3 gap-y-1 text-xs lg:block lg:space-y-1'>
						<p className='flex items-center gap-2'>
							<span className={`grid size-9 place-items-center rounded-md text-lg font-bold tabular-nums ${placementTone(me.placement)}`}>{me.placement}</span>
							<span className='text-sm font-bold'>{me.placement}º puesto</span>
						</p>
						<p className='font-semibold'>{match.queue}</p>
						<p className='text-muted tabular-nums'>
							Nivel {me.level} · {formatDuration(match.duration)}
						</p>
						<p className='ml-auto text-muted lg:ml-0' suppressHydrationWarning>
							{timeAgo(match.endedAt)}
						</p>
					</div>

					<div className='grid min-w-0 gap-2.5'>
						<Traits traits={me.traits} version={version} />
						<ul className='flex flex-wrap gap-1.5'>
							{me.units.map((unit, i) => (
								<li key={`${unit.id}-${i}`}>
									<Unit unit={unit} version={version} size='lg' />
								</li>
							))}
						</ul>
					</div>
				</div>

				<button
					type='button'
					aria-expanded={open}
					aria-label={open ? 'Ocultar los ocho jugadores' : 'Ver los ocho jugadores'}
					onClick={() => setOpen((value) => !value)}
					className='grid w-9 shrink-0 place-items-center border-l border-line text-muted transition-colors hover:bg-fg/5 hover:text-fg'
				>
					<CaretDownIcon size={15} weight='bold' className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
				</button>
			</div>

			<AnimatePresence initial={false}>
				{open && (
					<motion.div
						initial={reduceMotion ? false : { height: 0, opacity: 0 }}
						animate={{ height: 'auto', opacity: 1 }}
						exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
						transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
						className='overflow-hidden'
					>
						<ul className='divide-y divide-line border-t border-line bg-black/25'>
							{match.players.map((player) => (
								<LobbyRow key={player.puuid} player={player} isMe={player.puuid === me.puuid} region={region} version={version} />
							))}
						</ul>
					</motion.div>
				)}
			</AnimatePresence>
		</li>
	);
}

function LobbyRow({ player, isMe, region, version }: { player: TftPlayer; isMe: boolean; region: RegionId; version: string }) {
	return (
		<li className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 ${isMe ? 'bg-fg/[0.07]' : ''}`}>
			<span className={`grid size-6 shrink-0 place-items-center rounded text-xs font-bold tabular-nums ${placementTone(player.placement)}`}>{player.placement}</span>
			<div className='w-36 min-w-0'>
				{player.name ? (
					<Link
						href={`${profileHref(region, player.name, player.tag)}?juego=tft`}
						prefetch={false}
						className={`block truncate text-sm transition-colors hover:text-accent-hi ${isMe ? 'font-bold' : 'font-semibold'}`}
					>
						{player.name}
					</Link>
				) : (
					<span className='text-sm text-muted'>Jugador</span>
				)}
				<p className='text-[11px] text-muted tabular-nums'>
					Nivel {player.level}
					{player.damage > 0 && ` · ${player.damage} de daño`}
					{player.eliminated > 0 && ` · eliminó a ${player.eliminated}`}
				</p>
			</div>
			<ul className='flex flex-1 flex-wrap gap-1'>
				{player.units.map((unit, i) => (
					<li key={`${unit.id}-${i}`}>
						<Unit unit={unit} version={version} size='sm' />
					</li>
				))}
			</ul>
		</li>
	);
}
