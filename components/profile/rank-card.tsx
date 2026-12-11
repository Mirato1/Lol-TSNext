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
	/** Contenido extra debajo del rango, por ejemplo el grafico de LP de esa cola. */
	children?: React.ReactNode;
}

export function RankCard({ title, rank, unavailable, children }: RankCardProps) {
	const games = rank ? rank.wins + rank.losses : 0;

	return (
		<section className='panel p-4'>
			<div className='flex items-center justify-between'>
				<h2 className='kicker'>{title}</h2>
				{!rank && <p className='text-sm text-muted'>{unavailable ? 'No disponible' : 'Sin clasificar'}</p>}
			</div>
			{rank && (
				<>
					<div className='mt-3 flex items-center gap-3'>
						<GameIcon src={tierCrest(rank.tier)} alt='' eager className='size-16 bg-transparent object-contain' />
						<div className='min-w-0 flex-1'>
							<p className='flex items-center gap-1.5 text-xl leading-tight font-bold'>
								{tierLabel(rank.tier, rank.division)}
								{rank.hotStreak && <FireIcon size={16} weight='fill' className='text-ember' aria-label='En racha de victorias' />}
							</p>
							<p className='text-sm text-muted tabular-nums'>{rank.lp} LP</p>
						</div>
						<div className='text-right'>
							<p className='text-2xl leading-none font-bold tabular-nums'>
								{winRate(rank.wins, rank.losses)}
								<span className='text-sm text-muted'>%</span>
							</p>
							<p className='mt-1 text-xs text-muted tabular-nums'>
								{rank.wins}V {rank.losses}D
							</p>
						</div>
					</div>
					{/* Una sola barra partida en dos: lo ganado y lo perdido. */}
					<div className='mt-3 flex h-1 gap-0.5 overflow-hidden rounded-full'>
						<div className='bg-win' style={{ width: `${(rank.wins / Math.max(1, games)) * 100}%` }} />
						<div className='flex-1 bg-loss/70' />
					</div>
				</>
			)}
			{children}
		</section>
	);
}
