import Image from 'next/image';
import { AccountCard } from '@/components/home/account-card';
import { RecentSearches } from '@/components/home/recent-searches';
import { SearchForm } from '@/components/search-form';
import { MY_ACCOUNTS, type TrackedAccount } from '@/lib/accounts';
import { championSplash } from '@/lib/assets';
import { formatCompact } from '@/lib/format';
import { getAccount, getOverview, type PlayerOverview } from '@/lib/riot/api';
import { getVersion } from '@/lib/riot/ddragon';

// El home se regenera como mucho cada dos minutos: carga instantanea sin gastar rate limit.
export const revalidate = 120;

const FALLBACK_CHAMPION = 'Aatrox';

async function loadOverview(account: TrackedAccount): Promise<PlayerOverview | null> {
	try {
		const { puuid } = await getAccount(account.region, account.gameName, account.tagLine);
		return await getOverview(account.region, puuid);
	} catch {
		return null;
	}
}

export default async function Home() {
	const [version, overviews] = await Promise.all([getVersion(), Promise.all(MY_ACCOUNTS.map(loadOverview))]);
	const heroChampion = overviews[0]?.masteries[0]?.champion ?? FALLBACK_CHAMPION;

	// Campeones con mas maestria entre todas las cuentas, sin repetir.
	const mains = new Map<string, { name: string; points: number; owner: string }>();
	overviews.forEach((overview, i) => {
		for (const mastery of overview?.masteries ?? []) {
			const known = mains.get(mastery.champion);
			if (!known || known.points < mastery.points) {
				mains.set(mastery.champion, { name: mastery.name, points: mastery.points, owner: MY_ACCOUNTS[i]?.gameName ?? '' });
			}
		}
	});
	const mainList = [...mains.entries()].sort((a, b) => b[1].points - a[1].points).slice(0, 6);

	return (
		<main>
			<section className='relative isolate overflow-hidden'>
				<div
					aria-hidden
					className='absolute inset-y-0 right-0 -z-10 w-full opacity-35 [mask-image:linear-gradient(to_bottom,black_40%,transparent)] lg:w-[68%] lg:opacity-70 lg:[mask-image:linear-gradient(to_right,transparent,black_45%),linear-gradient(to_bottom,black_55%,transparent)] lg:[mask-composite:intersect]'
				>
					<Image
						src={championSplash(heroChampion)}
						alt=''
						fill
						priority
						sizes='(min-width: 1024px) 68vw, 100vw'
						className='object-cover object-[60%_20%]'
					/>
				</div>

				<div className='mx-auto grid min-h-[calc(100dvh-4rem)] max-w-[1400px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:py-16'>
					<div>
						<h1 className='rise text-4xl font-semibold leading-[1.05] tracking-tighter text-balance sm:text-5xl lg:text-6xl'>
							Soy <span className='text-accent'>Mirato</span> y te enseño a jugar <span className='text-accent'>TOP</span>
						</h1>
						<p
							style={{ '--i': 1 } as React.CSSProperties}
							className='rise mt-5 max-w-[52ch] text-base leading-relaxed text-muted sm:text-lg'
						>
							Seguí mis dos cuentas en vivo o buscá a cualquier jugador por Riot ID. Rápido y sin vueltas.
						</p>
						<div id='buscar' style={{ '--i': 2 } as React.CSSProperties} className='rise mt-8 scroll-mt-24'>
							<SearchForm variant='hero' />
							<RecentSearches />
						</div>
					</div>

					<div className='grid min-w-0 grid-cols-1 gap-4'>
						{MY_ACCOUNTS.map((account, i) => (
							<AccountCard
								key={`${account.region}:${account.gameName}`}
								account={account}
								overview={overviews[i] ?? null}
								version={version}
								index={i}
							/>
						))}
					</div>
				</div>
			</section>

			{mainList.length > 0 && (
				<section className='mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:py-24'>
					<h2 className='text-2xl font-semibold tracking-tight sm:text-3xl'>Los que más juego</h2>
					<p className='mt-2 max-w-[60ch] text-muted'>Mis campeones con más puntos de maestría entre las dos cuentas.</p>
					<ul className='mt-8 flex snap-x gap-4 overflow-x-auto pb-2'>
						{mainList.map(([champion, info]) => (
							<li key={champion} className='w-40 shrink-0 snap-start sm:w-48 lg:w-52'>
								<div className='relative aspect-[3/5] overflow-hidden rounded-xl bg-surface-2'>
									<Image
										src={`https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${champion}_0.jpg`}
										alt={info.name}
										fill
										sizes='13rem'
										className='object-cover transition-transform duration-700 ease-out-expo hover:scale-105'
									/>
								</div>
								<p className='mt-3 font-semibold'>{info.name}</p>
								<p className='text-sm text-muted'>
									<span className='font-mono'>{formatCompact(info.points)}</span> pts con {info.owner}
								</p>
							</li>
						))}
					</ul>
				</section>
			)}
		</main>
	);
}
