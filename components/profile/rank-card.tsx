import { FireIcon } from '@phosphor-icons/react/dist/ssr';
import { tierCrest } from '@/lib/assets';
import { tierLabel, winRate } from '@/lib/format';
import type { RankInfo } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';

interface RankCardProps {
	title: string;
	rank: RankInfo | null;
	/** La consulta de rango fallo: no sabemos si esta clasificado. */
	unavailable: boolean;
}

export function RankCard({ title, rank, unavailable }: RankCardProps) {
	return (
		<section className='rounded-xl border border-line bg-surface p-4'>
			<h2 className='text-sm font-medium text-muted'>{title}</h2>
			{rank ? (
				<div className='mt-3 flex items-center gap-3'>
					<GameIcon src={tierCrest(rank.tier)} alt='' eager className='size-14 bg-transparent object-contain' />
					<div className='min-w-0 flex-1'>
						<p className='flex items-center gap-1.5 font-semibold'>
							{tierLabel(rank.tier, rank.division)}
							{rank.hotStreak && (
								<FireIcon size={16} weight='fill' className='text-accent' aria-label='En racha de victorias' />
							)}
						</p>
						<p className='font-mono text-sm text-muted'>{rank.lp} LP</p>
					</div>
					<div className='text-right font-mono text-sm'>
						<p className='font-semibold'>{winRate(rank.wins, rank.losses)}%</p>
						<p className='text-muted'>
							<span className='text-win'>{rank.wins}V</span> <span className='text-loss'>{rank.losses}D</span>
						</p>
					</div>
				</div>
			) : (
				<p className='mt-3 text-sm text-muted'>{unavailable ? 'No disponible por ahora' : 'Sin clasificar'}</p>
			)}
		</section>
	);
}
