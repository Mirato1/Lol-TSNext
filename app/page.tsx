import { Ambient } from '@/components/ambient';
import { AccountCard } from '@/components/home/account-card';
import { HeroScene } from '@/components/home/hero-scene';
import { MainsShowcase, type MainChampion } from '@/components/home/mains-showcase';
import { RecentSearches } from '@/components/home/recent-searches';
import { ResultsMarquee, type MarqueeEntry } from '@/components/home/results-marquee';
import { WatchedTable } from '@/components/home/watched-table';
import { SearchForm } from '@/components/search-form';
import Link from 'next/link';
import { FavoriteCards } from '@/components/home/favorite-cards';
import { MY_ACCOUNTS, recentResults, type TrackedAccount } from '@/lib/accounts';
import { championSplash } from '@/lib/assets';
import { getWatched } from '@/lib/bot';
import { ArrowUpRightIcon, DiscordLogoIcon } from '@phosphor-icons/react/dist/ssr';
import { getAccount, getMatchPage, getOverview, type PlayerOverview } from '@/lib/riot/api';
import { getChampionBlurbs, getVersion } from '@/lib/riot/ddragon';
import type { MatchSummary } from '@/lib/riot/types';

// El home se regenera como mucho cada dos minutos: carga instantanea sin gastar rate limit.
export const revalidate = 120;

/** El sitio esta ambientado en Aatrox: su arte es siempre la portada. */
const COVER_CHAMPION = 'Aatrox';

interface AccountData {
	overview: PlayerOverview | null;
	matches: MatchSummary[];
}

async function loadAccount(account: TrackedAccount): Promise<AccountData> {
	try {
		const { puuid } = await getAccount(account.region, account.gameName, account.tagLine);
		const [overview, page] = await Promise.all([
			getOverview(account.region, puuid),
			getMatchPage(account.region, puuid).catch(() => null),
		]);
		return { overview, matches: page?.matches ?? [] };
	} catch {
		return { overview: null, matches: [] };
	}
}

export default async function Home() {
	const [version, accounts, watched] = await Promise.all([getVersion(), Promise.all(MY_ACCOUNTS.map(loadAccount)), getWatched()]);

	// Campeones con mas maestria entre todas las cuentas, sin repetir.
	const mains = new Map<string, Omit<MainChampion, 'blurb'>>();
	accounts.forEach(({ overview }, i) => {
		for (const mastery of overview?.masteries ?? []) {
			const known = mains.get(mastery.champion);
			if (!known || known.points < mastery.points) mains.set(mastery.champion, { ...mastery, owner: MY_ACCOUNTS[i]?.gameName ?? '' });
		}
	});
	const blurbs = await getChampionBlurbs(version).catch(() => new Map<string, string>());
	const mainList = [...mains.values()]
		.sort((a, b) => b.points - a.points)
		.slice(0, 6)
		.map((main) => ({ ...main, blurb: blurbs.get(main.champion) ?? '' }));

	// Ultimas partidas de todas las cuentas, de la mas nueva a la mas vieja.
	const recent: MarqueeEntry[] = accounts
		.flatMap(({ matches }, i) => matches.map((match) => ({ match, owner: MY_ACCOUNTS[i]?.gameName ?? '' })))
		.sort((a, b) => b.match.endedAt - a.match.endedAt)
		.slice(0, 14);

	return (
		<main>
			<Ambient champion={COVER_CHAMPION} />

			<section className='relative isolate flex min-h-[calc(100dvh-3.5rem)] flex-col overflow-hidden'>
				<div className='absolute inset-0 -z-10'>
					<HeroScene src={championSplash(COVER_CHAMPION)} />
				</div>

				<div className='mx-auto flex w-full max-w-[1400px] flex-1 flex-col justify-center px-4 pt-[38vh] pb-10 sm:px-6 lg:pt-10'>
					<h1 className='rise display max-w-[15ch] text-[clamp(2.6rem,11vw,4rem)] font-black text-balance lg:text-[clamp(4rem,5.6vw,5.75rem)]'>
						Tus partidas de LoL,{' '}
						<span className='text-accent-hi [text-shadow:0_0_42px_rgb(207_47_42/0.75)]'>al detalle</span>
					</h1>
					<p style={{ '--i': 1 } as React.CSSProperties} className='rise mt-5 max-w-[44ch] text-base leading-relaxed text-fg/75 sm:text-lg'>
						Buscá cualquier jugador por Riot ID y mirá su rango, builds, runas, LP y en qué puede mejorar. Rápido y sin anuncios.
					</p>
					<div id='buscar' style={{ '--i': 2 } as React.CSSProperties} className='rise mt-8 scroll-mt-24'>
						<SearchForm variant='hero' />
						<RecentSearches />
					</div>

					<div className='mt-10 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2'>
						{MY_ACCOUNTS.map((account, i) => (
							<AccountCard
								key={`${account.region}:${account.gameName}`}
								account={account}
								overview={accounts[i]?.overview ?? null}
								recent={recentResults(accounts[i]?.matches ?? [])}
								version={version}
								index={i}
							/>
						))}
						{/* Favoritos guardados en este navegador: se cargan despues, del lado del cliente. */}
						<FavoriteCards version={version} offset={MY_ACCOUNTS.length} />
					</div>
				</div>

				<ResultsMarquee entries={recent} version={version} />
			</section>

			{mainList.length > 0 && (
				<section className='mx-auto max-w-[1400px] px-4 py-20 sm:px-6 lg:py-28'>
					<h2 className='display text-4xl font-black sm:text-6xl'>Los que más juego</h2>
					<p className='mt-3 mb-8 max-w-[60ch] text-muted'>Mis campeones con más puntos de maestría entre las dos cuentas.</p>
					<MainsShowcase mains={mainList} version={version} />
				</section>
			)}

			{watched && watched.length > 0 && (
				<section className='mx-auto max-w-[1400px] px-4 pb-20 sm:px-6 lg:pb-28'>
					<h2 className='display text-4xl font-black sm:text-6xl'>Seguidos por el bot</h2>
					<p className='mt-3 mb-8 max-w-[60ch] text-muted'>
						Los jugadores que sigue niki-bot en Discord, en LoL y TFT, ordenados por rango. El número en color es el LP de los últimos 7 días.
					</p>
					{/* Promo del bot: de ahi salen estos datos. */}
					<a
						href='https://niki-bot.vercel.app/'
						target='_blank'
						rel='noreferrer'
						className='panel group mb-3 flex flex-col gap-4 p-5 transition-[border-color,box-shadow] duration-300 hover:border-accent/60 hover:shadow-[0_18px_50px_-18px_rgb(207_47_42/0.55)] sm:flex-row sm:items-center sm:gap-6'
					>
						<span className='grid size-14 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent-hi'>
							<DiscordLogoIcon size={30} weight='fill' />
						</span>
						<span className='min-w-0 flex-1'>
							<span className='block text-xl font-bold'>Sumá niki-bot a tu servidor de Discord</span>
							<span className='mt-1 block max-w-[70ch] text-sm leading-relaxed text-fg/70'>
								Avisa cuando alguien entra en partida, publica el resultado con el LP ganado o perdido, arma el resumen semanal y
								lleva el ranking del servidor. Sigue League of Legends, TFT y CS2.
							</span>
						</span>
						<span className='btn h-10 shrink-0 self-start px-5 text-xs sm:self-center'>
							Conocer niki-bot
							<ArrowUpRightIcon size={14} weight='bold' className='transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5' />
						</span>
					</a>
					<WatchedTable players={watched} />
					<Link href='/ranking' className='mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-hi hover:underline'>
						Ver el ranking completo, con récord y evolución del mes
						<ArrowUpRightIcon size={14} weight='bold' />
					</Link>
				</section>
			)}
		</main>
	);
}
