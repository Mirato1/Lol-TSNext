'use client';

import Link from 'next/link';
import { useState } from 'react';
import { championIcon, runeIcon, spellIcon } from '@/lib/assets';
import { csPerMinute, formatCompact, formatNumber, kdaRatio } from '@/lib/format';
import { profileHref, type RegionId } from '@/lib/regions';
import type { MatchSummary, PlayerLine, RuneTree, TeamLine } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';
import { ItemIcon } from '../item-icon';
import { BaronIcon, DragonIcon, TowerIcon } from '../objective-icons';
import { BuildPanel } from './build-panel';

interface MatchDetailProps {
	match: MatchSummary;
	region: RegionId;
	version: string;
	runeTrees: RuneTree[];
}

const TABS = [
	{ id: 'scoreboard', label: 'Marcador' },
	{ id: 'build', label: 'Build' },
] as const;

const COLUMNS = 'grid grid-cols-[minmax(180px,1.6fr)_96px_minmax(88px,1fr)_minmax(88px,1fr)_44px_60px_52px_180px] items-center gap-x-3';

/** Detalle de la partida: marcador de los diez jugadores y build (runas, objetos, habilidades). */
export function MatchDetail({ match, region, version, runeTrees }: MatchDetailProps) {
	const [tab, setTab] = useState<(typeof TABS)[number]['id']>('scoreboard');
	const teams = [...match.teams].sort((a, b) => Number(b.teamId === match.me.teamId) - Number(a.teamId === match.me.teamId));

	return (
		<div className='border-t border-line bg-black/25'>
			<div role='tablist' className='flex gap-1 border-b border-line px-3 pt-2'>
				{TABS.map((option) => (
					<button
						key={option.id}
						type='button'
						role='tab'
						aria-selected={tab === option.id}
						onClick={() => setTab(option.id)}
						className={`relative px-3 py-2 text-xs font-bold tracking-widest uppercase transition-colors ${
							tab === option.id ? 'text-fg' : 'text-muted hover:text-fg'
						}`}
					>
						{option.label}
						{tab === option.id && <span aria-hidden className='absolute inset-x-0 -bottom-px h-px bg-accent-hi' />}
					</button>
				))}
			</div>

			{tab === 'build' ? (
				<BuildPanel match={match} region={region} runeTrees={runeTrees} version={version} />
			) : (
				<div className='overflow-x-auto'>
					<div className='min-w-[860px] divide-y divide-line'>
						{teams.map((team) => (
							<TeamBlock
								key={team.teamId}
								team={team}
								players={match.players.filter((p) => p.teamId === team.teamId)}
								match={match}
								region={region}
								version={version}
							/>
						))}
					</div>
				</div>
			)}
		</div>
	);
}

interface TeamBlockProps {
	team: TeamLine;
	players: PlayerLine[];
	match: MatchSummary;
	region: RegionId;
	version: string;
}

function TeamBlock({ team, players, match, region, version }: TeamBlockProps) {
	return (
		<section className='px-3 py-3'>
			<header className={`${COLUMNS} kicker px-2 pb-2`}>
				<div className='flex items-center gap-3'>
					<span className={`text-sm font-bold tracking-normal normal-case ${team.win ? 'text-win' : 'text-loss'}`}>
						{team.win ? 'Victoria' : 'Derrota'}
					</span>
					<span className='flex items-center gap-2.5 tabular-nums'>
						<span className='flex items-center gap-1' title='Barones'>
							<BaronIcon /> {team.barons}
						</span>
						<span className='flex items-center gap-1' title='Dragones'>
							<DragonIcon /> {team.dragons}
						</span>
						<span className='flex items-center gap-1' title='Torres'>
							<TowerIcon /> {team.towers}
						</span>
					</span>
				</div>
				<span>KDA</span>
				<span>Daño</span>
				<span>Recibido</span>
				<span>Visión</span>
				<span>CS</span>
				<span>Oro</span>
				<span className='text-fg tabular-nums'>
					{team.kills} kills · {formatCompact(team.gold)}
				</span>
			</header>

			<ul className='grid gap-px'>
				{players.map((player) => {
					const isMe = player.puuid === match.me.puuid;
					return (
						<li key={player.puuid} className={`${COLUMNS} rounded-md px-2 py-1.5 text-sm ${isMe ? 'bg-fg/[0.07]' : ''}`}>
							<div className='flex min-w-0 items-center gap-2'>
								<div className='relative shrink-0'>
									<GameIcon src={championIcon(version, player.champion)} alt={player.champion} className='size-8 rounded' />
									<span className='absolute -right-1 -bottom-1 rounded-sm bg-bg px-1 text-[10px] leading-4 font-semibold tabular-nums'>
										{player.level}
									</span>
								</div>
								<div className='grid shrink-0 gap-0.5'>
									{player.spells.map((spell, i) => (
										<GameIcon key={i} src={spell && spellIcon(version, spell)} alt='' className='size-3.5 rounded-sm' />
									))}
								</div>
								<div className='grid shrink-0 gap-0.5'>
									<GameIcon src={player.keystone && runeIcon(player.keystone)} alt='' className='size-3.5 rounded-full bg-black/40' />
									<GameIcon src={player.subStyle && runeIcon(player.subStyle)} alt='' className='size-3.5 rounded-full bg-transparent p-px' />
								</div>
								{player.name ? (
									<Link
										href={profileHref(region, player.name, player.tag)}
										prefetch={false}
										className={`truncate transition-colors hover:text-accent-hi ${isMe ? 'font-bold' : ''}`}
									>
										{player.name}
									</Link>
								) : (
									<span className='truncate text-muted'>Bot</span>
								)}
								<span
									className={`ml-auto shrink-0 rounded-sm px-1 text-[10px] leading-4 font-bold ${
										player.place === 1 ? 'bg-ember text-bg' : 'text-muted'
									}`}
									title='Puesto y nota de la partida (50 es el promedio de los diez jugadores)'
								>
									{player.place === 1 ? 'MVP' : `${player.place}º`} <span className='font-semibold opacity-75 tabular-nums'>{player.score}</span>
								</span>
							</div>

							<div className='text-xs tabular-nums'>
								<p className='font-semibold'>
									{player.kills}/<span className='text-accent-hi'>{player.deaths}</span>/{player.assists}
								</p>
								<p className='text-muted'>
									{kdaRatio(player.kills, player.deaths, player.assists)} · {Math.round(player.kp * 100)}%
								</p>
							</div>

							<Meter value={player.damage} max={match.maxDamage} className='bg-accent' />
							<Meter value={player.taken} max={match.maxTaken} className='bg-muted/70' />

							<p className='text-xs tabular-nums' title={`${player.controlWards} wards de control`}>
								{player.vision}
							</p>
							<div className='text-xs tabular-nums'>
								<p>{player.cs}</p>
								<p className='text-muted'>{csPerMinute(player.cs, match.duration)}/m</p>
							</div>
							<p className='text-xs tabular-nums'>{formatCompact(player.gold)}</p>

							<div className='flex gap-0.5'>
								{player.items.map((item, i) => (
									<ItemIcon key={i} version={version} id={item} className='size-6 rounded-sm' />
								))}
							</div>
						</li>
					);
				})}
			</ul>
		</section>
	);
}

/** Valor con una barra proporcional al maximo de la partida. Sin riel de fondo. */
function Meter({ value, max, className }: { value: number; max: number; className: string }) {
	return (
		<div>
			<p className='text-xs tabular-nums'>{formatNumber(value)}</p>
			<div className={`mt-1 h-1 rounded-full ${className}`} style={{ width: `${Math.max(4, (value / max) * 100)}%` }} />
		</div>
	);
}
