import { Ambient } from '@/components/ambient';
import { AccountCard } from '@/components/home/account-card';
import { HeroScene } from '@/components/home/hero-scene';
import { MainsShowcase, type MainChampion } from '@/components/home/mains-showcase';
import { RecentSearches } from '@/components/home/recent-searches';
import { ResultsMarquee, type MarqueeEntry } from '@/components/home/results-marquee';
import { WatchedTable } from '@/components/home/watched-table';
import { SearchForm } from '@/components/search-form';
import { MY_ACCOUNTS, type TrackedAccount } from '@/lib/accounts';
import { championSplash } from '@/lib/assets';
import { getWatched } from '@/lib/bot';
import { getAccount, getMatchPage, getOverview, type PlayerOverview } from '@/lib/riot/api';
import { getVersion } from '@/lib/riot/ddragon';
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
	const mains = new Map<string, MainChampion>();
	accounts.forEach(({ overview }, i) => {
		for (const mastery of overview?.masteries ?? []) {
			const known = mains.get(mastery.champion);
			if (!known || known.points < mastery.points) mains.set(mastery.champion, { ...mastery, owner: MY_ACCOUNTS[i]?.gameName ?? '' });
		}
	});
	const mainList = [...mains.values()].sort((a, b) => b.points - a.points).slice(0, 6);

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
					<h1 className='rise display max-w-[13ch] text-[clamp(2.6rem,11vw,4rem)] font-black text-balance lg:text-[clamp(4rem,5.6vw,5.75rem)]'>
						Soy Mirato y te enseño a jugar{' '}
						<span className='text-accent-hi [text-shadow:0_0_42px_rgb(207_47_42/0.75)]'>Top</span>
					</h1>
					<p style={{ '--i': 1 } as React.CSSProperties} className='rise mt-5 max-w-[44ch] text-base leading-relaxed text-fg/75 sm:text-lg'>
						Seguí mis dos cuentas en vivo o buscá a cualquier jugador por Riot ID. Rápido y sin vueltas.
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
								matches={accounts[i]?.matches ?? []}
								version={version}
								index={i}
							/>
						))}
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
						Los jugadores que sigue niki-bot en Discord, ordenados por rango. El número en color es el LP de los últimos 7 días.
					</p>
					<WatchedTable players={watched} />
				</section>
			)}
		</main>
	);
}
