import { TwitchLogoIcon } from '@phosphor-icons/react/dist/ssr';

export function SiteFooter() {
	return (
		<footer className='mt-20'>
			<div aria-hidden className='vein opacity-60' />
			<div className='mx-auto flex max-w-[1400px] flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-end md:justify-between'>
				<div>
					<p className='display text-3xl font-black'>
						Mira<span className='text-accent-hi'>Top</span>
					</p>
					<p className='mt-2 flex items-center gap-3 text-sm text-muted'>
						<a
							href='https://clips.twitch.tv/SmokyPoisedGooseDxAbomb-lZ99mx0sGMLWptYq?ab_channel=mantarraya'
							target='_blank'
							rel='noreferrer'
							className='font-semibold text-fg transition-colors hover:text-accent-hi'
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
				</div>
				<p className='max-w-md text-xs leading-relaxed text-muted md:text-right'>
					MiraTOP no está respaldado por Riot Games ni refleja sus opiniones. League of Legends y Riot Games son marcas
					registradas de Riot Games, Inc.
				</p>
			</div>
		</footer>
	);
}
