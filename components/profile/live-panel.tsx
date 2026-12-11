import Link from 'next/link';
import { championIcon, runeIcon, spellIcon, tierCrest } from '@/lib/assets';
import { tierLabel, winRate } from '@/lib/format';
import { profileHref, type RegionId } from '@/lib/regions';
import type { LiveDetail, LivePlayer } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';

interface LivePanelProps {
	live: LiveDetail;
	region: RegionId;
	version: string;
	/** PUUID del perfil que se esta mirando, para resaltarlo. */
	puuid: string;
}

/** Partida en curso: los dos equipos con campeon, hechizos, runa clave y rango de cada jugador. */
export function LivePanel({ live, region, version, puuid }: LivePanelProps) {
	const teams = [...new Set(live.players.map((p) => p.teamId))];
	return (
		<div className='grid gap-3'>
			<p className='panel flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 text-sm'>
				<span className='font-bold'>{live.queue}</span>
				{live.startedAt > 0 && (
					<span className='text-muted' suppressHydrationWarning>
						Empezó hace {Math.max(0, Math.round((Date.now() - live.startedAt) / 60_000))} minutos
					</span>
				)}
			</p>
			<div className='grid gap-3 lg:grid-cols-2'>
				{teams.map((teamId) => (
					<section key={teamId} className='panel overflow-hidden'>
						<h3 className={`kicker border-b border-line px-4 py-2.5 ${teamId === 100 ? 'text-[#7fb2ff]' : 'text-accent-hi'}`}>
							{teamId === 100 ? 'Equipo azul' : 'Equipo rojo'}
						</h3>
						<ul className='divide-y divide-line'>
							{live.players
								.filter((p) => p.teamId === teamId)
								.map((player, i) => (
									<LiveRow key={player.puuid ?? i} player={player} region={region} version={version} highlight={player.puuid === puuid} />
								))}
						</ul>
					</section>
				))}
			</div>
		</div>
	);
}

function LiveRow({ player, region, version, highlight }: { player: LivePlayer; region: RegionId; version: string; highlight: boolean }) {
	const { rank } = player;
	return (
		<li className={`flex items-center gap-3 px-4 py-2.5 ${highlight ? 'bg-fg/[0.07]' : ''}`}>
			<GameIcon src={player.champion ? championIcon(version, player.champion) : null} alt={player.championName} className='size-10 rounded-md' />
			<div className='grid shrink-0 gap-0.5'>
				{player.spells.map((spell, i) => (
					<GameIcon key={i} src={spell && spellIcon(version, spell)} alt='' className='size-[1.125rem] rounded-sm' />
				))}
			</div>
			<GameIcon src={player.keystone && runeIcon(player.keystone)} alt='' className='size-7 rounded-full bg-black/40' />
			<div className='min-w-0 flex-1'>
				{player.name ? (
					<Link
						href={profileHref(region, player.name, player.tag)}
						prefetch={false}
						className={`block truncate text-sm transition-colors hover:text-accent-hi ${highlight ? 'font-bold' : 'font-semibold'}`}
					>
						{player.name}
					</Link>
				) : (
					<span className='text-sm text-muted'>Jugador oculto</span>
				)}
				<p className='truncate text-xs text-muted'>{player.championName}</p>
			</div>
			{rank ? (
				<div className='flex items-center gap-2 text-right'>
					<div>
						<p className='text-xs leading-tight font-bold'>{tierLabel(rank.tier, rank.division)}</p>
						<p className='text-[11px] text-muted tabular-nums'>
							{rank.lp} LP · {winRate(rank.wins, rank.losses)}%
						</p>
					</div>
					<GameIcon src={tierCrest(rank.tier)} alt='' className='size-8 bg-transparent object-contain' />
				</div>
			) : (
				<p className='text-xs text-muted'>Sin clasificar</p>
			)}
		</li>
	);
}
