import { championIcon } from '@/lib/assets';
import type { MatchSummary } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';

export interface MarqueeEntry {
	match: MatchSummary;
	owner: string;
}

function Row({ entries, version, hidden }: { entries: MarqueeEntry[]; version: string; hidden?: boolean }) {
	return (
		<ul aria-hidden={hidden} className='flex shrink-0 items-center'>
			{entries.map(({ match, owner }) => {
				const { me } = match;
				return (
					<li key={match.id} className='flex items-center gap-2.5 border-r border-line px-6 text-sm'>
						<span className={`h-6 w-1 rounded-full ${match.remake ? 'bg-muted' : me.win ? 'bg-win' : 'bg-loss'}`} />
						<GameIcon src={championIcon(version, me.champion)} alt='' eager className='size-7 rounded' />
						<span className='font-bold'>{me.champion}</span>
						<span className='tabular-nums'>
							{me.kills}/<span className='text-accent-hi'>{me.deaths}</span>/{me.assists}
						</span>
						<span className='text-xs text-muted'>
							{match.queue} · {owner}
						</span>
					</li>
				);
			})}
		</ul>
	);
}

/** Cinta con las ultimas partidas de las cuentas propias. Se pausa al pasar el mouse. */
export function ResultsMarquee({ entries, version }: { entries: MarqueeEntry[]; version: string }) {
	if (entries.length === 0) return null;
	return (
		<div
			aria-label='Últimas partidas'
			className='marquee relative overflow-hidden border-y border-line bg-bg/60 py-3 backdrop-blur-md [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]'
			style={{ '--marquee-duration': `${entries.length * 5}s` } as React.CSSProperties}
		>
			<div className='marquee-track flex w-max'>
				<Row entries={entries} version={version} />
				<Row entries={entries} version={version} hidden />
			</div>
		</div>
	);
}
