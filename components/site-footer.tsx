import { TwitchLogoIcon } from '@phosphor-icons/react/dist/ssr';

export function SiteFooter() {
	return (
		<footer className='border-t border-line'>
			<div className='mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-6 text-sm text-muted sm:px-6 md:flex-row md:items-center md:justify-between'>
				<p className='flex items-center gap-2'>
					<a
						href='https://clips.twitch.tv/SmokyPoisedGooseDxAbomb-lZ99mx0sGMLWptYq?ab_channel=mantarraya'
						target='_blank'
						rel='noreferrer'
						className='font-semibold text-accent'
					>
						Mirato
					</a>
					<span>{new Date().getFullYear()}</span>
					<a
						href='https://twitch.tv/mirato123'
						target='_blank'
						rel='noreferrer'
						aria-label='Canal de Twitch'
						className='transition-colors hover:text-fg'
					>
						<TwitchLogoIcon size={18} weight='fill' />
					</a>
				</p>
				<p className='max-w-xl text-xs leading-relaxed md:text-right'>
					MiraTOP no está respaldado por Riot Games ni refleja sus opiniones. League of Legends y Riot Games son marcas
					registradas de Riot Games, Inc.
				</p>
			</div>
		</footer>
	);
}
