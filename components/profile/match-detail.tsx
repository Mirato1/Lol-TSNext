import Link from 'next/link';
import { championIcon, itemIcon, runeIcon, spellIcon } from '@/lib/assets';
import { csPerMinute, formatCompact, formatNumber, kdaRatio } from '@/lib/format';
import { profileHref, type RegionId } from '@/lib/regions';
import type { MatchSummary, PlayerLine, TeamLine } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';
import { BaronIcon, DragonIcon, TowerIcon } from '../objective-icons';

interface MatchDetailProps {
	match: MatchSummary;
	region: RegionId;
	version: string;
}

const COLUMNS = 'grid grid-cols-[minmax(170px,1.6fr)_92px_minmax(88px,1fr)_minmax(88px,1fr)_52px_64px_60px_176px] items-center gap-x-3';

/** Tabla completa de la partida: un bloque por equipo, el del jugador primero. */
export function MatchDetail({ match, region, version }: MatchDetailProps) {
	const teams = [...match.teams].sort((a, b) => Number(b.teamId === match.me.teamId) - Number(a.teamId === match.me.teamId));

	return (
		<div className='overflow-x-auto border-t border-line bg-surface'>
			<div className='min-w-[840px] divide-y divide-line'>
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
	);
}

function TeamBlock({
	team,
	players,
	match,
	region,
	version,
}: MatchDetailProps & { team: TeamLine; players: PlayerLine[] }) {
	return (
		<section className='px-3 py-3 sm:px-4'>
			<header className={`${COLUMNS} pb-2 text-xs text-muted`}>
				<div className='flex items-center gap-3'>
					<span className={`font-semibold ${team.win ? 'text-win' : 'text-loss'}`}>{team.win ? 'Victoria' : 'Derrota'}</span>
					<span className='flex items-center gap-2.5 font-mono'>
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
				<span className='font-mono'>
					{team.kills} kills · {formatCompact(team.gold)}
				</span>
			</header>

			<ul className='grid gap-1'>
				{players.map((player) => {
					const isMe = player.puuid === match.me.puuid;
					return (
						<li
							key={player.puuid}
							className={`${COLUMNS} rounded-lg px-2 py-1.5 text-sm ${isMe ? (team.win ? 'bg-win/12' : 'bg-loss/12') : ''}`}
						>
							<div className='flex min-w-0 items-center gap-2'>
								<div className='relative'>
									<GameIcon src={championIcon(version, player.champion)} alt={player.champion} className='size-8 rounded-md' />
									<span className='absolute -bottom-1 -right-1 rounded bg-bg px-1 font-mono text-[10px] leading-4 text-fg'>
										{player.level}
									</span>
								</div>
								<div className='grid gap-0.5'>
									{player.spells.map((spell, i) => (
										<GameIcon key={i} src={spell && spellIcon(version, spell)} alt='' className='size-3.5 rounded-sm' />
									))}
								</div>
								<div className='grid gap-0.5'>
									<GameIcon src={player.keystone && runeIcon(player.keystone)} alt='' className='size-3.5 rounded-full' />
									<GameIcon
										src={player.subStyle && runeIcon(player.subStyle)}
										alt=''
										className='size-3.5 rounded-full bg-transparent p-px'
									/>
								</div>
								{player.name ? (
									<Link
										href={profileHref(region, player.name, player.tag)}
										className={`truncate hover:text-accent hover:underline ${isMe ? 'font-semibold' : ''}`}
									>
										{player.name}
									</Link>
								) : (
									<span className='truncate text-muted'>Bot</span>
								)}
							</div>

							<div className='font-mono text-xs'>
								<p>
									{player.kills}/<span className='text-loss'>{player.deaths}</span>/{player.assists}
								</p>
								<p className='text-muted'>
									{kdaRatio(player.kills, player.deaths, player.assists)} · {Math.round(player.kp * 100)}%
								</p>
							</div>

							<Meter value={player.damage} max={match.maxDamage} className='bg-loss' />
							<Meter value={player.taken} max={match.maxTaken} className='bg-muted' />

							<p className='font-mono text-xs' title={`${player.controlWards} wards de control`}>
								{player.vision}
							</p>
							<div className='font-mono text-xs'>
								<p>{player.cs}</p>
								<p className='text-muted'>{csPerMinute(player.cs, match.duration)}/m</p>
							</div>
							<p className='font-mono text-xs'>{formatCompact(player.gold)}</p>

							<div className='flex gap-0.5'>
								{player.items.map((item, i) => (
									<GameIcon key={i} src={item ? itemIcon(version, item) : null} alt='' className='size-6 rounded-md' />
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
			<p className='font-mono text-xs'>{formatNumber(value)}</p>
			<div className={`mt-1 h-1 rounded-full ${className}`} style={{ width: `${Math.max(4, (value / max) * 100)}%` }} />
		</div>
	);
}
