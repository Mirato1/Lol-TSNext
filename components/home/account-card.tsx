import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/ssr';
import Link from 'next/link';
import type { RecentResult, TrackedAccount } from '@/lib/accounts';
import { profileIcon, tierCrest } from '@/lib/assets';
import { tierLabel, winRate } from '@/lib/format';
import { REGIONS, profileHref } from '@/lib/regions';
import type { PlayerOverview } from '@/lib/riot/api';
import { GameIcon } from '../game-icon';
import { LiveBadge } from '../live-badge';

interface AccountCardProps {
	account: TrackedAccount;
	overview: PlayerOverview | null;
	/** Ultimas partidas, la mas nueva primero. */
	recent: RecentResult[];
	version: string;
	index: number;
	/** Es un favorito del visitante: en lugar de la flecha deja el hueco para el boton de la estrella. */
	favorite?: boolean;
}

/** Tarjeta de una cuenta en el home (propia o favorita): rango en vivo, racha reciente y acceso al perfil. */
export function AccountCard({ account, overview, recent, version, index, favorite = false }: AccountCardProps) {
	// Muestra Solo/Duo; si no esta clasificado ahi, cae a Flex.
	const ranks = overview?.ranks;
	const rank = ranks?.solo ?? ranks?.flex ?? null;
	const queue = ranks?.solo ? 'Solo/Duo' : 'Flex';
	const recentWins = recent.filter((result) => result.win).length;

	return (
		<Link
			href={profileHref(account.region, account.gameName, account.tagLine)}
			style={{ '--i': index + 4 } as React.CSSProperties}
			className='rise panel group relative flex flex-col gap-4 overflow-hidden p-4 transition-[border-color,translate,box-shadow] duration-300 ease-out-expo hover:-translate-y-1 hover:border-accent/60 hover:shadow-[0_18px_50px_-18px_rgb(207_47_42/0.55)]'
		>
			<div className='flex items-center gap-3.5'>
				<GameIcon
					src={overview ? profileIcon(version, overview.summoner.profileIconId) : null}
					alt=''
					eager
					className='size-12 rounded-md ring-1 ring-line-strong'
				/>
				<div className='min-w-0 flex-1'>
					<p className='truncate text-xl leading-tight font-bold'>
						{account.gameName}
						<span className='ml-1 text-sm font-medium text-muted'>#{account.tagLine}</span>
					</p>
					<p className='text-xs text-muted'>
						<span className='font-semibold text-fg/80'>{REGIONS[account.region].label}</span>
						{overview && <span> · Nivel {overview.summoner.summonerLevel}</span>}
					</p>
				</div>
				{favorite ? (
					<span aria-hidden className='size-7 shrink-0' />
				) : (
					<ArrowUpRightIcon
						size={18}
						weight='bold'
						className='shrink-0 text-muted transition-[color,translate] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-hi'
					/>
				)}
			</div>

			{overview?.live && (
				<div>
					<LiveBadge live={overview.live} />
				</div>
			)}

			{/* Misma estructura con o sin rango, asi las tarjetas quedan alineadas entre si. */}
			<div className='mt-auto flex min-h-10 items-center justify-between gap-4'>
				<div className='flex min-w-0 items-center gap-2.5'>
					<GameIcon
						src={tierCrest(rank?.tier ?? 'unranked')}
						alt=''
						eager
						className={`size-10 shrink-0 bg-transparent object-contain ${rank ? '' : 'opacity-50'}`}
					/>
					<div className='min-w-0'>
						<p className={`truncate leading-tight font-bold ${rank ? '' : 'text-fg/70'}`}>
							{!overview ? 'Sin datos por ahora' : rank ? tierLabel(rank.tier, rank.division) : overview.ranks ? 'Sin clasificar' : 'Rango no disponible'}
						</p>
						<p className='truncate text-xs text-muted'>
							{rank
								? `${rank.lp} LP · ${winRate(rank.wins, rank.losses)}% · ${queue}`
								: recent.length > 0
									? `${recentWins}V ${recent.length - recentWins}D · últimas ${recent.length}`
									: 'Sin partidas recientes'}
						</p>
					</div>
				</div>

				{/* Racha: un bloque por partida, la mas nueva a la izquierda. */}
				{recent.length > 0 && (
					<ol aria-label='Últimas partidas' className='flex shrink-0 gap-[3px]'>
						{recent.map((m) => (
							<li key={m.id} title={m.win ? 'Victoria' : 'Derrota'} className={`h-6 w-1.5 rounded-full ${m.win ? 'bg-win' : 'bg-loss/70'}`} />
						))}
					</ol>
				)}
			</div>
		</Link>
	);
}
