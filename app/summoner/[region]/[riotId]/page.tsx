import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { GameIcon } from '@/components/game-icon';
import { RememberVisit } from '@/components/home/recent-searches';
import { MatchHistory } from '@/components/profile/match-history';
import { RankCard } from '@/components/profile/rank-card';
import { RefreshButton } from '@/components/profile/refresh-button';
import { HistorySkeleton, ProfileSkeleton } from '@/components/profile/skeletons';
import { StateMessage } from '@/components/profile/state-message';
import { championIcon, championSplash, profileIcon } from '@/lib/assets';
import { formatCompact } from '@/lib/format';
import { QUEUE_FILTERS, resolveQueueFilter } from '@/lib/queues';
import { REGIONS, isRegion, parseRiotId, profileHref, type RegionId } from '@/lib/regions';
import { getAccount, getMatchPage, getOverview, type PlayerOverview } from '@/lib/riot/api';
import { describeRiotError } from '@/lib/riot/client';
import { getVersion } from '@/lib/riot/ddragon';
import type { MatchPage, RiotAccount } from '@/lib/riot/types';

interface PageProps {
	params: Promise<{ region: string; riotId: string }>;
	searchParams: Promise<{ cola?: string }>;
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
	const [{ region, riotId }, { cola }] = await Promise.all([params, searchParams]);
	const target = resolveParams(region, riotId);
	if (!target) notFound();

	return (
		<main>
			<Suspense fallback={<ProfileSkeleton />}>
				<Profile region={target.region} gameName={target.gameName} tagLine={target.tagLine} filterId={cola} />
			</Suspense>
		</main>
	);
}

interface ProfileProps {
	region: RegionId;
	gameName: string;
	tagLine: string;
	filterId: string | undefined;
}

async function Profile({ region, gameName, tagLine, filterId }: ProfileProps) {
	let account: RiotAccount;
	let overview: PlayerOverview;
	try {
		account = await getAccount(region, gameName, tagLine);
		overview = await getOverview(region, account.puuid);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return (
			<div className='mx-auto max-w-3xl px-4 py-16 sm:px-6'>
				<StateMessage title={title} detail={`${gameName}#${tagLine} en ${REGIONS[region].label}. ${detail}`}>
					<Link href='/#buscar' className='flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-fg'>
						Buscar otro jugador
					</Link>
				</StateMessage>
			</div>
		);
	}

	const version = await getVersion();
	const filter = resolveQueueFilter(filterId);
	const href = profileHref(region, account.gameName, account.tagLine);
	const { summoner, ranks, masteries } = overview;
	const splash = masteries[0]?.champion;

	return (
		<>
			<RememberVisit region={region} gameName={account.gameName} tagLine={account.tagLine} />

			<header className='relative isolate overflow-hidden border-b border-line'>
				{splash && (
					<div
						aria-hidden
						className='absolute inset-y-0 right-0 -z-10 w-full opacity-30 [mask-image:linear-gradient(to_right,transparent,black_70%)] md:w-3/4 md:opacity-50'
					>
						<Image src={championSplash(splash)} alt='' fill priority sizes='(min-width: 768px) 75vw, 100vw' className='object-cover object-[50%_18%]' />
					</div>
				)}
				<div className='mx-auto flex max-w-[1400px] items-center gap-5 px-4 py-8 sm:px-6 sm:py-10'>
					<div className='relative shrink-0'>
						<GameIcon src={profileIcon(version, summoner.profileIconId)} alt='' eager className='size-20 rounded-xl sm:size-24' />
						<span className='absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-md border border-line bg-bg px-2 font-mono text-xs leading-5'>
							{summoner.summonerLevel}
						</span>
					</div>
					<div className='min-w-0'>
						<h1 className='truncate text-2xl font-semibold tracking-tight sm:text-4xl'>
							{account.gameName}
							<span className='font-normal text-muted'> #{account.tagLine}</span>
						</h1>
						<p className='mt-1 text-sm text-muted'>
							Servidor <span className='font-mono font-medium text-fg'>{REGIONS[region].label}</span>
						</p>
						<div className='mt-4'>
							<RefreshButton puuid={account.puuid} />
						</div>
					</div>
				</div>
			</header>

			<div className='mx-auto grid max-w-[1400px] gap-6 px-4 py-6 sm:px-6 xl:grid-cols-[300px_minmax(0,1fr)]'>
				<aside className='grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1'>
					<RankCard title='Clasificatoria Solo/Duo' rank={ranks?.solo ?? null} unavailable={ranks === null} />
					<RankCard title='Clasificatoria Flex' rank={ranks?.flex ?? null} unavailable={ranks === null} />
					{masteries.length > 0 && (
						<section className='rounded-xl border border-line bg-surface p-4 sm:col-span-2 lg:col-span-1'>
							<h2 className='text-sm font-medium text-muted'>Maestría</h2>
							<ul className='mt-3 grid gap-3'>
								{masteries.map((mastery) => (
									<li key={mastery.champion} className='flex items-center gap-3'>
										<GameIcon src={championIcon(version, mastery.champion)} alt='' className='size-10 rounded-lg' />
										<div className='min-w-0 flex-1'>
											<p className='truncate font-medium'>{mastery.name}</p>
											<p className='text-xs text-muted'>Nivel {mastery.level}</p>
										</div>
										<p className='font-mono text-sm'>{formatCompact(mastery.points)}</p>
									</li>
								))}
							</ul>
						</section>
					)}
				</aside>

				<section aria-label='Historial de partidas' className='min-w-0'>
					<nav aria-label='Filtrar por cola' className='mb-3 flex gap-1.5 overflow-x-auto'>
						{QUEUE_FILTERS.map((option) => {
							const active = option.id === filter.id;
							return (
								<Link
									key={option.id}
									href={option.id === 'all' ? href : `${href}?cola=${option.id}`}
									scroll={false}
									aria-current={active ? 'page' : undefined}
									className={`rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
										active ? 'bg-fg text-bg' : 'text-muted hover:bg-surface-2 hover:text-fg'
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
	// La key remonta la lista cuando llegan partidas nuevas o cambia el filtro.
	return (
		<MatchHistory
			key={`${queue ?? 'all'}:${page.matches[0]?.id ?? 'empty'}`}
			region={region}
			puuid={puuid}
			version={version}
			queue={queue}
			initial={page}
		/>
	);
}
