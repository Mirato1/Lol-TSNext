import Link from 'next/link';
import { tierCrest } from '@/lib/assets';
import type { WatchedPlayer, WatchedRank } from '@/lib/bot';
import { tierLabel } from '@/lib/format';
import { REGIONS, profileHref } from '@/lib/regions';
import { GameIcon } from '../game-icon';

const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIVISIONS = ['IV', 'III', 'II', 'I'];

/** Valor comparable de un rango: tier, despues division, despues LP. */
const strength = (rank: WatchedRank | null) =>
	rank ? TIERS.indexOf(rank.tier) * 10_000 + Math.max(0, DIVISIONS.indexOf(rank.division)) * 1_000 + rank.lp : -1;

function RankCell({ rank }: { rank: WatchedRank | null }) {
	if (!rank) return <span className='text-sm text-muted'>Sin clasificar</span>;
	return (
		<span className='flex items-center gap-2.5'>
			<GameIcon src={tierCrest(rank.tier)} alt='' className='size-8 bg-transparent object-contain' />
			<span>
				<span className='block text-sm leading-tight font-semibold'>{tierLabel(rank.tier, rank.division)}</span>
				<span className='block text-xs text-muted tabular-nums'>
					{rank.lp} LP
					{rank.weekDelta !== 0 && (
						<span className={`ml-1.5 font-bold ${rank.weekDelta > 0 ? 'text-win' : 'text-loss'}`}>
							{rank.weekDelta > 0 ? '+' : ''}
							{rank.weekDelta}
						</span>
					)}
				</span>
			</span>
		</span>
	);
}

/** Tabla de posiciones de los jugadores que sigue el bot, ordenada por rango de Solo/Duo. Suma TFT cuando el bot lo informa. */
export function WatchedTable({ players }: { players: WatchedPlayer[] }) {
	const sorted = [...players].sort(
		(a, b) => strength(b.solo) - strength(a.solo) || strength(b.flex) - strength(a.flex) || strength(b.tft) - strength(a.tft),
	);
	// La columna de TFT solo aparece si el bot informa ese rango para alguien.
	const showTft = players.some((player) => player.tft !== null);

	return (
		<div className='panel overflow-hidden'>
			<div className='overflow-x-auto'>
				<table className={`w-full text-left ${showTft ? 'min-w-[720px]' : 'min-w-[560px]'}`}>
					<thead>
						<tr className='kicker border-b border-line'>
							<th className='w-12 py-3 pl-4 font-semibold'>N.º</th>
							<th className='py-3 font-semibold'>Jugador</th>
							<th className='py-3 font-semibold'>Solo/Duo</th>
							<th className='py-3 pr-4 font-semibold'>Flex</th>
							{showTft && <th className='py-3 pr-4 font-semibold'>TFT</th>}
						</tr>
					</thead>
					<tbody>
						{sorted.map((player, i) => (
							<tr key={`${player.gameName}#${player.tagLine}`} className='border-b border-line transition-colors last:border-0 hover:bg-fg/[0.04]'>
								<td className='py-2.5 pl-4 text-sm font-bold text-muted tabular-nums'>{i + 1}</td>
								<td className='py-2.5 pr-4'>
									{player.region ? (
										<Link
											href={profileHref(player.region, player.gameName, player.tagLine)}
											prefetch={false}
											className='font-semibold transition-colors hover:text-accent-hi'
										>
											{player.gameName}
											<span className='ml-1 text-xs font-medium text-muted'>#{player.tagLine}</span>
										</Link>
									) : (
										<span className='font-semibold'>{player.gameName}</span>
									)}
									{player.region && <span className='ml-2 text-[10px] font-semibold text-muted'>{REGIONS[player.region].label}</span>}
								</td>
								<td className='py-2.5 pr-4'>
									<RankCell rank={player.solo} />
								</td>
								<td className='py-2.5 pr-4'>
									<RankCell rank={player.flex} />
								</td>
								{showTft && (
									<td className='py-2.5 pr-4'>
										{player.tft && player.region ? (
											<Link
												href={`${profileHref(player.region, player.gameName, player.tagLine)}?vista=tft`}
												prefetch={false}
												aria-label={`Perfil de TFT de ${player.gameName}`}
												className='inline-block rounded-md transition-opacity hover:opacity-75'
											>
												<RankCell rank={player.tft} />
											</Link>
										) : (
											<RankCell rank={player.tft} />
										)}
									</td>
								)}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
