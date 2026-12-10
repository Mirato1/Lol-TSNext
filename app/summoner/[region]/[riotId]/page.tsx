import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Ambient } from '@/components/ambient';
import { GameIcon } from '@/components/game-icon';
import { RememberVisit } from '@/components/home/recent-searches';
import { LiveBadge } from '@/components/live-badge';
import { MasteryGrid } from '@/components/profile/mastery-grid';
import { MatchHistory } from '@/components/profile/match-history';
import { RankCard } from '@/components/profile/rank-card';
import { RefreshButton } from '@/components/profile/refresh-button';
import { HistorySkeleton, ProfileSkeleton } from '@/components/profile/skeletons';
import { StateMessage } from '@/components/profile/state-message';
import { championIcon, championSplash, profileIcon } from '@/lib/assets';
import { formatCompact } from '@/lib/format';
import { QUEUE_FILTERS, resolveQueueFilter } from '@/lib/queues';
import { REGIONS, isRegion, parseRiotId, profileHref, type RegionId } from '@/lib/regions';
import { getAccount, getAllMasteries, getMatchPage, getOverview, type PlayerOverview } from '@/lib/riot/api';
import { describeRiotError } from '@/lib/riot/client';
import { getRuneTrees, getVersion } from '@/lib/riot/ddragon';
import type { MasteryInfo, MatchPage, RiotAccount } from '@/lib/riot/types';

interface PageProps {
	params: Promise<{ region: string; riotId: string }>;
	searchParams: Promise<{ cola?: string; vista?: string }>;
}

function resolveParams(region: string, riotId: string) {
	if (!isRegion(region)) return null;
	const parsed = parseRiotId(decodeURIComponent(riotId), region);
	return parsed ? { region, ...parsed } : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { region, riotId } = await params;
	const target = resolveParams(region, riotId);
	if (!target) return { title: 'Jugador no encontrado' };
	return {
		title: `${target.gameName}#${target.tagLine} (${REGIONS[target.region].label})`,
		description: `Rango, maestrías e historial de partidas de ${target.gameName}#${target.tagLine}.`,
	};
}

export default async function SummonerPage({ params, searchParams }: PageProps) {
	const [{ region, riotId }, { cola, vista }] = await Promise.all([params, searchParams]);
	const target = resolveParams(region, riotId);
	if (!target) notFound();

	return (
		<main>
			<Suspense fallback={<ProfileSkeleton />}>
				<Profile region={target.region} gameName={target.gameName} tagLine={target.tagLine} filterId={cola} view={vista === 'maestria' ? 'mastery' : 'matches'} />
			</Suspense>
		</main>
	);
}

interface ProfileProps {
	region: RegionId;
	gameName: string;
	tagLine: string;
	filterId: string | undefined;
	view: 'matches' | 'mastery';
}

async function Profile({ region, gameName, tagLine, filterId, view }: ProfileProps) {
	let account: RiotAccount;
	let overview: PlayerOverview;
	try {
		account = await getAccount(region, gameName, tagLine);
		overview = await getOverview(region, account.puuid);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return (
			<div className='mx-auto max-w-3xl px-4 py-16 sm:px-6'>
				<Ambient champion='Aatrox' />
				<StateMessage title={title} detail={`${gameName}#${tagLine} en ${REGIONS[region].label}. ${detail}`}>
					<Link href='/#buscar' className='btn h-10 px-5 text-xs'>
						Buscar otro jugador
					</Link>
				</StateMessage>
			</div>
		);
	}

	const version = await getVersion();
	const filter = resolveQueueFilter(filterId);
	const href = profileHref(region, account.gameName, account.tagLine);
	const { summoner, live, ranks, masteries } = overview;
	const main = masteries[0]?.champion ?? 'Aatrox';

	return (
		<>
			<RememberVisit region={region} gameName={account.gameName} tagLine={account.tagLine} />
			{/* El color de toda la pagina sale del campeon principal del jugador. */}
			<Ambient champion={main} />

			<header className='relative isolate overflow-hidden'>
				<div
					aria-hidden
					className='absolute inset-y-0 right-0 -z-10 w-full opacity-40 [mask-image:linear-gradient(to_right,transparent,black_80%)] md:w-[58%] md:opacity-90 md:[mask-image:linear-gradient(to_right,transparent,black_60%),linear-gradient(to_bottom,black_55%,transparent)] md:[mask-composite:intersect]'
				>
					<Image src={championSplash(main)} alt='' fill priority sizes='(min-width: 768px) 58vw, 100vw' className='object-cover object-[50%_18%]' />
				</div>
				<div className='mx-auto flex max-w-[1400px] items-center gap-5 px-4 py-10 sm:gap-6 sm:px-6 sm:py-12'>
					<div className='rise relative shrink-0'>
						<GameIcon
							src={profileIcon(version, summoner.profileIconId)}
							alt=''
							eager
							className='size-20 rounded-lg ring-1 ring-line-strong sm:size-24'
						/>
						<span className='absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-line-strong bg-bg px-2 text-xs leading-5 font-bold tabular-nums'>
							{summoner.summonerLevel}
						</span>
					</div>
					<div className='min-w-0'>
						<h1 style={{ '--i': 1 } as React.CSSProperties} className='rise display text-[clamp(2.5rem,7vw,5rem)] font-black'>
							{account.gameName}
							<span className='ml-2 font-sans text-[0.32em] font-semibold tracking-normal text-muted'>#{account.tagLine}</span>
						</h1>
						<div style={{ '--i': 2 } as React.CSSProperties} className='rise mt-3 flex flex-wrap items-center gap-3'>
							<span className='rounded-full border border-line-strong px-2.5 py-1 text-xs font-semibold'>{REGIONS[region].label}</span>
							{live && <LiveBadge live={live} />}
							<RefreshButton puuid={account.puuid} />
						</div>
					</div>
				</div>
			</header>

			<div className='mx-auto grid max-w-[1400px] grid-cols-1 gap-5 px-4 pb-6 sm:px-6 xl:grid-cols-[320px_minmax(0,1fr)]'>
				<aside className='grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1'>
					<RankCard title='Solo/Duo' rank={ranks?.solo ?? null} unavailable={ranks === null} />
					<RankCard title='Flex' rank={ranks?.flex ?? null} unavailable={ranks === null} />
					{masteries.length > 0 && (
						<section className='panel p-4 sm:col-span-2 xl:col-span-1'>
							<div className='flex items-center justify-between'>
								<h2 className='kicker'>Maestría</h2>
								<Link href={`${href}?vista=maestria`} scroll={false} className='text-xs font-semibold text-accent-hi hover:underline'>
									Ver todas
								</Link>
							</div>
							<ul className='mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1'>
								{masteries.map((mastery) => (
									<li key={mastery.champion} className='flex items-center gap-3'>
										<GameIcon src={championIcon(version, mastery.champion)} alt='' className='size-10 rounded-md' />
										<div className='min-w-0 flex-1'>
											<p className='truncate leading-tight font-semibold'>{mastery.name}</p>
											<p className='text-xs text-muted'>Nivel {mastery.level}</p>
										</div>
										<p className='font-bold tabular-nums'>{formatCompact(mastery.points)}</p>
									</li>
								))}
							</ul>
						</section>
					)}
				</aside>

				<section className='min-w-0'>
					<nav aria-label='Sección del perfil' className='mb-3 flex gap-6 border-b border-line'>
						{[
							{ id: 'matches', label: 'Partidas', to: href },
							{ id: 'mastery', label: 'Maestría', to: `${href}?vista=maestria` },
						].map((tab) => (
							<Link
								key={tab.id}
								href={tab.to}
								scroll={false}
								aria-current={view === tab.id ? 'page' : undefined}
								className={`relative pb-2.5 text-sm font-bold tracking-wide uppercase transition-colors ${
									view === tab.id ? 'text-fg' : 'text-muted hover:text-fg'
								}`}
							>
								{tab.label}
								{view === tab.id && <span aria-hidden className='absolute inset-x-0 -bottom-px h-px bg-accent-hi shadow-[0_0_10px_1px_var(--accent)]' />}
							</Link>
						))}
					</nav>
					{view === 'mastery' ? (
						<Suspense fallback={<HistorySkeleton />}>
							<Mastery region={region} puuid={account.puuid} version={version} />
						</Suspense>
					) : (
						<>
					<nav aria-label='Filtrar por cola' className='mb-3 flex gap-1 overflow-x-auto'>
						{QUEUE_FILTERS.map((option) => {
							const active = option.id === filter.id;
							return (
								<Link
									key={option.id}
									href={option.id === 'all' ? href : `${href}?cola=${option.id}`}
									scroll={false}
									aria-current={active ? 'page' : undefined}
									className={`rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${
										active ? 'bg-fg text-bg' : 'text-muted hover:bg-fg/10 hover:text-fg'
									}`}
								>
									{option.label}
								</Link>
							);
						})}
					</nav>
					<Suspense key={filter.id} fallback={<HistorySkeleton />}>
						<History region={region} puuid={account.puuid} version={version} queue={filter.queue} />
					</Suspense>
						</>
					)}
				</section>
			</div>
		</>
	);
}

async function History({ region, puuid, version, queue }: { region: RegionId; puuid: string; version: string; queue: number | undefined }) {
	let page: MatchPage;
	try {
		page = await getMatchPage(region, puuid, 0, queue);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return <StateMessage title={title} detail={detail} />;
	}
	const runeTrees = await getRuneTrees(version);
	// La key remonta la lista cuando llegan partidas nuevas o cambia el filtro.
	return (
		<MatchHistory
			key={`${queue ?? 'all'}:${page.matches[0]?.id ?? 'empty'}`}
			region={region}
			puuid={puuid}
			version={version}
			queue={queue}
			initial={page}
			runeTrees={runeTrees}
		/>
	);
}

async function Mastery({ region, puuid, version }: { region: RegionId; puuid: string; version: string }) {
	let masteries: MasteryInfo[];
	try {
		masteries = await getAllMasteries(region, puuid);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return <StateMessage title={title} detail={detail} />;
	}
	if (masteries.length === 0) return <StateMessage title='Sin maestría' detail='Este jugador todavía no tiene puntos de maestría.' />;
	return <MasteryGrid masteries={masteries} version={version} />;
}
