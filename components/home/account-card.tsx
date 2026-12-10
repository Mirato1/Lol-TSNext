import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/ssr';
import Link from 'next/link';
import type { TrackedAccount } from '@/lib/accounts';
import { profileIcon, tierCrest } from '@/lib/assets';
import { tierLabel, winRate } from '@/lib/format';
import { REGIONS, profileHref } from '@/lib/regions';
import type { PlayerOverview } from '@/lib/riot/api';
import { GameIcon } from '../game-icon';

interface AccountCardProps {
	account: TrackedAccount;
	overview: PlayerOverview | null;
	version: string;
	index: number;
}

/** Tarjeta de una cuenta propia en el home: rango en vivo y acceso al perfil. */
export function AccountCard({ account, overview, version, index }: AccountCardProps) {
	// Muestra Solo/Duo; si no esta clasificado ahi, cae a Flex.
	const ranks = overview?.ranks;
	const rank = ranks?.solo ?? ranks?.flex ?? null;
	const queue = ranks?.solo ? 'Solo/Duo' : 'Flex';

	return (
		<Link
			href={profileHref(account.region, account.gameName, account.tagLine)}
			style={{ '--i': index + 3 } as React.CSSProperties}
			className='rise group flex flex-col gap-5 rounded-xl border border-line bg-surface/90 p-5 backdrop-blur-sm transition-[border-color,translate] duration-300 hover:-translate-y-0.5 hover:border-accent'
		>
			<div className='flex items-center gap-4'>
				<GameIcon
					src={overview ? profileIcon(version, overview.summoner.profileIconId) : null}
					alt=''
					eager
					className='size-14 rounded-lg'
				/>
				<div className='min-w-0 flex-1'>
					<p className='truncate text-lg font-semibold'>
						{account.gameName}
						<span className='font-normal text-muted'> #{account.tagLine}</span>
					</p>
					<p className='text-sm text-muted'>
						<span className='font-mono font-medium text-fg'>{REGIONS[account.region].label}</span>
						{overview && <span> · Nivel {overview.summoner.summonerLevel}</span>}
					</p>
				</div>
				<ArrowUpRightIcon
					size={20}
					weight='bold'
					className='shrink-0 text-muted transition-[color,translate] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent'
				/>
			</div>

			{!overview ? (
				<p className='text-sm text-muted'>Sin datos en este momento. Entrá al perfil para reintentar.</p>
			) : rank ? (
				<div className='flex items-center gap-4'>
					<GameIcon src={tierCrest(rank.tier)} alt='' eager className='size-12 bg-transparent object-contain' />
					<div className='flex-1'>
						<p className='font-semibold'>{tierLabel(rank.tier, rank.division)}</p>
						<p className='text-sm text-muted'>
							<span className='font-mono'>{rank.lp} LP</span> en {queue}
						</p>
					</div>
					<div className='text-right font-mono text-sm'>
						<p className='font-semibold'>{winRate(rank.wins, rank.losses)}% WR</p>
						<p className='text-muted'>
							<span className='text-win'>{rank.wins}V</span> <span className='text-loss'>{rank.losses}D</span>
						</p>
					</div>
				</div>
			) : (
				<p className='text-sm text-muted'>
					{overview.ranks ? 'Sin clasificar esta temporada.' : 'Rango no disponible por ahora.'}
				</p>
			)}
		</Link>
	);
}
