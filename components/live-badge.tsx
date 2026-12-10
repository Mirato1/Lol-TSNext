import type { LiveGame } from '@/lib/riot/types';

/** Indicador de partida en curso. El punto solo aparece cuando el jugador esta realmente jugando. */
export function LiveBadge({ live }: { live: LiveGame }) {
	return (
		<span className='inline-flex items-center gap-2 rounded-full border border-accent/50 bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent-hi'>
			<span className='relative flex size-2'>
				<span className='live-ping absolute inset-0 rounded-full bg-accent-hi' />
				<span className='relative size-2 rounded-full bg-accent-hi' />
			</span>
			En partida
			<span className='font-medium text-fg/80'>
				{live.champion ? `${live.champion}, ` : ''}
				{live.queue}
			</span>
		</span>
	);
}
