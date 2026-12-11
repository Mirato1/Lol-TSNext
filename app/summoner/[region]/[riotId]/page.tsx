import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Ambient } from '@/components/ambient';
import { GameIcon } from '@/components/game-icon';
import { HeroScene } from '@/components/home/hero-scene';
import { RememberVisit } from '@/components/home/recent-searches';
import { LiveBadge } from '@/components/live-badge';
import { ActivityCalendar } from '@/components/profile/activity-calendar';
import { AnalysisPanel } from '@/components/profile/analysis-panel';
import { ChampionPanel } from '@/components/profile/champion-panel';
import { DuosPanel } from '@/components/profile/duos-panel';
import { FavoriteButton } from '@/components/profile/favorite-button';
import { LivePanel } from '@/components/profile/live-panel';
import { LpChart } from '@/components/profile/lp-chart';
import { MasteryGrid } from '@/components/profile/mastery-grid';
import { MatchHistory } from '@/components/profile/match-history';
import { ChampionStats, PlayedWith, ProfileStore } from '@/components/profile/profile-store';
import { RankCard } from '@/components/profile/rank-card';
import { RefreshButton } from '@/components/profile/refresh-button';
import { HistorySkeleton, ProfileSkeleton } from '@/components/profile/skeletons';
import { StateMessage } from '@/components/profile/state-message';
import { TftFavorites } from '@/components/tft/tft-favorites';
import { TftHistory } from '@/components/tft/tft-history';
import { TrackButton } from '@/components/profile/track-button';
import { analyze } from '@/lib/analysis';
import { championReport } from '@/lib/champion';
import { findDuos } from '@/lib/duos';
import { championIcon, championSplash, profileIcon } from '@/lib/assets';
import { formatCompact } from '@/lib/format';
import { botConfigured, getWatched } from '@/lib/bot';
import { attachLp, getLpSeries, lpByDay, rankedByDay, type LpQueue } from '@/lib/lp';
import { QUEUE_FILTERS, resolveQueueFilter } from '@/lib/queues';
import { REGIONS, compareHref, isRegion, parseRiotId, profileHref, type RegionId } from '@/lib/regions';
import { ArrowLeftIcon, ScalesIcon } from '@phosphor-icons/react/dist/ssr';
import {
	getAccount,
	getActivity,
	getAllMasteries,
	getAnalysisMatches,
	getChampionMatches,
	getRecentSample,
	getLiveDetail,
	getMatchPage,
	getOverview,
	type PlayerOverview,
} from '@/lib/riot/api';
import { describeRiotError } from '@/lib/riot/client';
import { getBootIds, getChampionMap, getItemMap, getRuneTrees, getVersion } from '@/lib/riot/ddragon';
import { getTftAccount, getTftMatchPage, getTftRanks, tftConfigured } from '@/lib/tft/api';
import type { MasteryInfo, MatchPage, RankInfo, RiotAccount } from '@/lib/riot/types';

const VIEWS = {
	partidas: 'Partidas',
	analisis: 'Análisis',
	maestria: 'Maestría',
	duos: 'Compañeros',
	'en-vivo': 'En vivo',
} as const;

type View = keyof typeof VIEWS;
type Game = 'lol' | 'tft';

interface PageProps {
	params: Promise<{ region: string; riotId: string }>;
	searchParams: Promise<{ cola?: string; vista?: string; juego?: string; campeon?: string }>;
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
	const [{ region, riotId }, { cola, vista, juego, campeon }] = await Promise.all([params, searchParams]);
	const target = resolveParams(region, riotId);
	if (!target) notFound();
	const view: View = vista && vista in VIEWS ? (vista as View) : 'partidas';
	// TFT es otro juego, no una vista de LoL. `vista=tft` se acepta por los links viejos.
	const game: Game = (juego === 'tft' || vista === 'tft') && tftConfigured() ? 'tft' : 'lol';

	return (
		<main>
			<Suspense fallback={<ProfileSkeleton />}>
				<Profile region={target.region} gameName={target.gameName} tagLine={target.tagLine} filterId={cola} view={view} game={game} champion={campeon} />
			</Suspense>
		</main>
	);
}

interface ProfileProps {
	region: RegionId;
	gameName: string;
	tagLine: string;
	filterId: string | undefined;
	view: View;
	game: Game;
	/** Id de Data Dragon del campeon a detallar; reemplaza a la vista elegida. */
	champion: string | undefined;
}

async function Profile({ region, gameName, tagLine, filterId, view: requested, game, champion }: ProfileProps) {
	// Con un campeon elegido no hay pestaña activa: su detalle ocupa el lugar de la vista.
	const view = champion ? null : requested;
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
	// La pestaña "En vivo" solo existe mientras el jugador esta en partida.
	const tabs = (Object.keys(VIEWS) as View[]).filter((id) => id !== 'en-vivo' || live !== null);
	// En modo TFT hace falta su PUUID (distinto del de LoL) para el historial y para "Actualizar".
	const tftAccount = game === 'tft' ? await getTftAccount(region, account.gameName, account.tagLine).catch(() => null) : null;

	return (
		<ProfileStore>
			<RememberVisit region={region} gameName={account.gameName} tagLine={account.tagLine} />
			{/* El color de toda la pagina sale del campeon principal del jugador. */}
			<Ambient champion={main} />

			<header className='relative isolate'>
				{/*
				  Mismo shader que el home, con el campeon principal del jugador. El lienzo es mas alto que el
				  encabezado: sigue por detras de las pestañas y se funde hacia abajo, asi no hay un corte.
				*/}
				<div className='pointer-events-none absolute inset-x-0 top-0 -z-10 h-[44rem] [mask-image:linear-gradient(to_bottom,black_42%,transparent)]'>
					<HeroScene src={championSplash(main)} variant='banner' />
					{/* Velo para que el texto se lea tambien sobre artes claros. */}
					<div className='absolute inset-0 bg-[linear-gradient(90deg,rgb(9_8_10/0.55),transparent_55%),linear-gradient(180deg,transparent_30%,rgb(9_8_10/0.5)_62%)]' />
				</div>
				<div className='mx-auto flex min-h-[18rem] max-w-[1400px] items-center gap-5 px-4 py-10 sm:min-h-[23rem] sm:gap-6 sm:px-6'>
					<div className='rise relative shrink-0'>
						<GameIcon
							src={profileIcon(version, summoner.profileIconId)}
							alt=''
							eager
							className='size-20 rounded-lg ring-1 ring-line-strong sm:size-28'
						/>
						<span className='absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-line-strong bg-bg px-2 text-xs leading-5 font-bold tabular-nums'>
							{summoner.summonerLevel}
						</span>
					</div>
					<div className='min-w-0'>
						<p style={{ '--i': 1 } as React.CSSProperties} className='rise kicker flex items-center gap-2 text-fg/85 [text-shadow:0_1px_8px_rgb(0_0_0/0.9)]'>
							<span className='rounded bg-bg/70 px-1.5 py-0.5 text-fg'>{REGIONS[region].label}</span>
							{masteries[0] && <span>Main {masteries[0].name}</span>}
						</p>
						<h1 style={{ '--i': 2 } as React.CSSProperties} className='rise display mt-2 text-[clamp(1.9rem,7vw,5.25rem)] font-black [overflow-wrap:anywhere] [text-shadow:0_4px_30px_rgb(0_0_0/0.7)]'>
							{account.gameName}
							<span className='ml-2 inline-block text-[0.32em] font-semibold tracking-normal whitespace-nowrap text-fg/75'>#{account.tagLine}</span>
						</h1>
						<div style={{ '--i': 3 } as React.CSSProperties} className='rise mt-4 flex flex-wrap items-center gap-3'>
							{tftConfigured() && (
								<nav aria-label='Juego' className='flex gap-1 rounded-full border border-line-strong bg-bg/70 p-1 backdrop-blur-md'>
									{(
										[
											{ id: 'lol', label: 'League of Legends', short: 'LoL', to: href },
											{ id: 'tft', label: 'Teamfight Tactics', short: 'TFT', to: `${href}?juego=tft` },
										] as const
									).map((option) => (
										<Link
											key={option.id}
											href={option.to}
											scroll={false}
											aria-current={game === option.id ? 'page' : undefined}
											className={`rounded-full px-3.5 py-1 text-xs font-bold tracking-wide whitespace-nowrap transition-colors ${
												game === option.id ? 'bg-fg text-bg' : 'text-fg/75 hover:bg-fg/10 hover:text-fg'
											}`}
										>
											<span className='hidden sm:inline'>{option.label}</span>
											<span className='sm:hidden'>{option.short}</span>
										</Link>
									))}
								</nav>
							)}
							<RefreshButton puuid={account.puuid} tftPuuid={tftAccount?.puuid} />
							{botConfigured() && (
								<Suspense fallback={null}>
									<Track region={region} gameName={account.gameName} tagLine={account.tagLine} puuid={account.puuid} />
								</Suspense>
							)}
							<FavoriteButton region={region} gameName={account.gameName} tagLine={account.tagLine} />
							<Link
								href={compareHref({ region, gameName: account.gameName, tagLine: account.tagLine })}
								className='flex h-8 items-center gap-1.5 rounded-full border border-line-strong bg-bg/70 px-3.5 text-xs font-bold tracking-wide text-fg/75 backdrop-blur-md transition-colors hover:bg-fg/10 hover:text-fg'
							>
								<ScalesIcon size={14} weight='bold' />
								Comparar
							</Link>
							{live && <LiveBadge live={live} />}
						</div>
					</div>
				</div>
			</header>

			{game === 'tft' ? (
				<Suspense fallback={<div className='mx-auto max-w-[1400px] px-4 pb-6 sm:px-6'><HistorySkeleton /></div>}>
					<TftBody region={region} puuid={tftAccount?.puuid ?? null} version={version} />
				</Suspense>
			) : (
			<div className='mx-auto grid max-w-[1400px] grid-cols-1 gap-5 px-4 pb-6 sm:px-6 xl:grid-cols-[320px_minmax(0,1fr)]'>
				{/*
				  En escritorio esto es la columna izquierda. En pantallas chicas el contenedor se "disuelve" (contents)
				  y sus dos bloques se ordenan alrededor del historial: rangos arriba, el resto abajo.
				*/}
				<div className='contents xl:col-start-1 xl:row-start-1 xl:grid xl:content-start xl:gap-3'>
				<div className='order-1 grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1'>
					<Suspense
						fallback={
							<>
								<RankCard title='Solo/Duo' rank={ranks?.solo ?? null} unavailable={ranks === null} />
								<RankCard title='Flex' rank={ranks?.flex ?? null} unavailable={ranks === null} />
							</>
						}
					>
						<Ranks puuid={account.puuid} ranks={ranks} />
					</Suspense>
				</div>
				<aside className='order-3 grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1'>
					{view === 'partidas' && (
						<Suspense fallback={<div className='skeleton h-44' />}>
							<Activity region={region} puuid={account.puuid} />
						</Suspense>
					)}
					{masteries.length > 0 && (
						<section className='panel p-4'>
							<div className='flex items-center justify-between'>
								<h2 className='kicker'>Maestría</h2>
								<Link href={`${href}?vista=maestria`} scroll={false} className='text-xs font-semibold text-accent-hi hover:underline'>
									Ver todas
								</Link>
							</div>
							<ul className='mt-2 grid gap-0.5'>
								{masteries.map((mastery) => (
									<li key={mastery.champion}>
										<Link
											href={`${href}?campeon=${mastery.champion}`}
											scroll={false}
											aria-current={champion?.toLowerCase() === mastery.champion.toLowerCase() ? 'page' : undefined}
											className='group -mx-2 flex items-center gap-3 rounded-md px-2 py-1 transition-colors hover:bg-fg/[0.06] aria-[current]:bg-fg/[0.08]'
										>
											<GameIcon src={championIcon(version, mastery.champion)} alt='' className='size-9 rounded-md' />
											<div className='min-w-0 flex-1'>
												<p className='truncate text-sm leading-tight font-semibold transition-colors group-hover:text-accent-hi'>{mastery.name}</p>
												<p className='text-xs text-muted'>Nivel {mastery.level}</p>
											</div>
											<p className='text-sm font-bold tabular-nums'>{formatCompact(mastery.points)}</p>
										</Link>
									</li>
								))}
							</ul>
						</section>
					)}
					{view === 'partidas' && (
						<>
							<ChampionStats version={version} href={href} />
							<PlayedWith region={region} href={`${href}?vista=duos`} />
						</>
					)}
					{/* En el detalle de un campeon: con quien jugo esas partidas. */}
					{champion && <PlayedWith region={region} />}
				</aside>
				</div>

				<section className='order-2 min-w-0 xl:col-start-2 xl:row-start-1'>
					<nav aria-label='Sección del perfil' className='mb-3 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-panel-solid/80 p-1 backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
						{tabs.map((id) => (
							<Link
								key={id}
								href={id === 'partidas' ? href : `${href}?vista=${id}`}
								scroll={false}
								aria-current={view === id ? 'page' : undefined}
								className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${
									view === id ? 'bg-fg text-bg' : 'text-fg/70 hover:bg-fg/10 hover:text-fg'
								}`}
							>
								{id === 'en-vivo' && <span className='size-2 rounded-full bg-accent-hi' />}
								{VIEWS[id]}
							</Link>
						))}
					</nav>

					{champion && (
						<Suspense key={champion} fallback={<HistorySkeleton />}>
							<Champion region={region} puuid={account.puuid} version={version} champion={champion} href={href} />
						</Suspense>
					)}
					{view === 'maestria' && (
						<Suspense fallback={<HistorySkeleton />}>
							<Mastery region={region} puuid={account.puuid} version={version} href={href} />
						</Suspense>
					)}
					{view === 'analisis' && (
						<Suspense fallback={<HistorySkeleton />}>
							<Analysis region={region} puuid={account.puuid} />
						</Suspense>
					)}
					{view === 'duos' && (
						<Suspense fallback={<HistorySkeleton />}>
							<Duos region={region} puuid={account.puuid} version={version} player={{ gameName: account.gameName, tagLine: account.tagLine }} />
						</Suspense>
					)}
					{view === 'en-vivo' && (
						<Suspense fallback={<HistorySkeleton />}>
							<Live region={region} puuid={account.puuid} version={version} />
						</Suspense>
					)}
					{view === 'partidas' && (
						<>
							<Suspense key={filter.id} fallback={<HistorySkeleton />}>
								<History
									region={region}
									puuid={account.puuid}
									version={version}
									queue={filter.queue}
									queues={QUEUE_FILTERS.map((option) => ({
										label: option.label,
										href: option.id === 'all' ? href : `${href}?cola=${option.id}`,
										active: option.id === filter.id,
									}))}
								/>
							</Suspense>
						</>
					)}
				</section>
			</div>
			)}
		</ProfileStore>
	);
}

interface HistoryProps {
	region: RegionId;
	puuid: string;
	version: string;
	queue: number | undefined;
	queues: { label: string; href: string; active: boolean }[];
}

async function History({ region, puuid, version, queue, queues }: HistoryProps) {
	let page: MatchPage;
	// El LP por dia solo tiene sentido cuando el filtro es una cola clasificatoria.
	const lpQueue: LpQueue | null = queue === 420 ? 'RANKED_SOLO_5x5' : queue === 440 ? 'RANKED_FLEX_SR' : null;
	const lpSeries = lpQueue ? getLpSeries(puuid, lpQueue) : Promise.resolve(null);
	try {
		page = await getMatchPage(region, puuid, 0, queue);
		await attachLp(page.matches, puuid);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return <StateMessage title={title} detail={detail} />;
	}
	const [runeTrees, series] = await Promise.all([getRuneTrees(version), lpSeries]);
	// La key remonta la lista cuando llegan partidas nuevas o cambia el filtro.
	return (
		<MatchHistory
			key={`${queue ?? 'all'}:${page.matches[0]?.id ?? 'empty'}`}
			region={region}
			puuid={puuid}
			version={version}
			queue={queue}
			queues={queues}
			initial={page}
			runeTrees={runeTrees}
			lpByDay={series ? lpByDay(series) : undefined}
		/>
	);
}

async function Mastery({ region, puuid, version, href }: { region: RegionId; puuid: string; version: string; href: string }) {
	let masteries: MasteryInfo[];
	try {
		masteries = await getAllMasteries(region, puuid);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return <StateMessage title={title} detail={detail} />;
	}
	if (masteries.length === 0) return <StateMessage title='Sin maestría' detail='Este jugador todavía no tiene puntos de maestría.' />;
	return <MasteryGrid masteries={masteries} version={version} href={href} />;
}

/** Detalle de un campeon del jugador: su resumen y las partidas recientes en las que lo uso. */
async function Champion({ region, puuid, version, champion: requested, href }: { region: RegionId; puuid: string; version: string; champion: string; href: string }) {
	const champions = await getChampionMap(version);
	const champion = [...champions.values()].find((entry) => entry.id.toLowerCase() === requested.toLowerCase());
	if (!champion) return <StateMessage title='Campeón desconocido' detail='No existe un campeón con ese nombre. Elegí uno desde la maestría o el historial.' />;

	try {
		const [{ matches, sample }, masteries, items, runeTrees, bootIds] = await Promise.all([
			getChampionMatches(region, puuid, champion.id),
			getAllMasteries(region, puuid).catch(() => [] as MasteryInfo[]),
			getItemMap(version),
			getRuneTrees(version),
			getBootIds(version),
		]);
		await attachLp(matches, puuid);
		return (
			<div className='grid gap-3'>
				{/* Salida explicita del detalle: las pestañas solas no dejan claro como volver. */}
				<Link
					href={href}
					scroll={false}
					className='panel flex w-fit items-center gap-2 px-3.5 py-2 text-sm font-semibold text-fg/80 transition-colors hover:border-accent/60 hover:text-accent-hi'
				>
					<ArrowLeftIcon size={15} weight='bold' />
					Volver a todas las partidas
				</Link>
				<ChampionPanel
					champion={champion}
					mastery={masteries.find((mastery) => mastery.champion === champion.id) ?? null}
					report={championReport(matches, items, bootIds)}
					sample={sample}
					version={version}
					runeTrees={runeTrees}
					now={Date.now()}
				/>
				{matches.length === 0 ? (
					<StateMessage title='Sin partidas recientes' detail={`No usó a ${champion.name} en las ${sample} partidas recientes que revisamos.`} />
				) : (
					<MatchHistory
						key={`${champion.id}:${matches[0]?.id}`}
						region={region}
						puuid={puuid}
						version={version}
						queue={undefined}
						queues={[]}
						initial={{ matches, nextStart: null }}
						runeTrees={runeTrees}
					/>
				)}
			</div>
		);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return <StateMessage title={title} detail={detail} />;
	}
}

/** Compañeros frecuentes sobre la muestra amplia de partidas recientes. */
async function Duos({ region, puuid, version, player }: { region: RegionId; puuid: string; version: string; player: { gameName: string; tagLine: string } }) {
	try {
		const report = findDuos(await getRecentSample(region, puuid));
		if (report.duos.length === 0) {
			return <StateMessage title='Sin compañeros frecuentes' detail={`No repitió equipo con nadie en sus ${report.games} partidas recientes.`} />;
		}
		return <DuosPanel report={report} region={region} player={player} version={version} now={Date.now()} />;
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return <StateMessage title={title} detail={detail} />;
	}
}

async function Analysis({ region, puuid }: { region: RegionId; puuid: string }) {
	try {
		const { matches, basis } = await getAnalysisMatches(region, puuid);
		const analysis = analyze(matches);
		if (analysis.aspects.length < 3) {
			return <StateMessage title='Pocas partidas' detail='Hacen falta al menos cinco partidas recientes para armar el análisis.' />;
		}
		return <AnalysisPanel analysis={analysis} basis={basis} />;
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return <StateMessage title={title} detail={detail} />;
	}
}

async function Live({ region, puuid, version }: { region: RegionId; puuid: string; version: string }) {
	const live = await getLiveDetail(region, puuid);
	if (!live) return <StateMessage title='Sin partida en curso' detail='La partida terminó o Riot todavía no la publica. Probá actualizar.' />;
	return <LivePanel live={live} region={region} version={version} puuid={puuid} />;
}

/** Tarjetas de rango de las dos colas, cada una con su grafico de LP si el bot sigue a este jugador. */
async function Ranks({ puuid, ranks }: { puuid: string; ranks: { solo: RankInfo | null; flex: RankInfo | null } | null }) {
	const [solo, flex] = await Promise.all([getLpSeries(puuid, 'RANKED_SOLO_5x5'), getLpSeries(puuid, 'RANKED_FLEX_SR')]);
	return (
		<>
			<RankCard title='Solo/Duo' rank={ranks?.solo ?? null} unavailable={ranks === null}>
				{solo && <LpChart title='Solo/Duo' series={solo} />}
			</RankCard>
			<RankCard title='Flex' rank={ranks?.flex ?? null} unavailable={ranks === null}>
				{flex && <LpChart title='Flex' series={flex} />}
			</RankCard>
		</>
	);
}

/** Boton para que el bot siga al jugador, o la marca de que ya lo sigue. */
async function Track({ region, gameName, tagLine, puuid }: { region: RegionId; gameName: string; tagLine: string; puuid: string }) {
	const watched = await getWatched();
	// Si la lista no esta disponible (bot sin actualizar) no se ofrece el boton.
	if (!watched) return null;
	return <TrackButton region={region} gameName={gameName} tagLine={tagLine} tracked={watched.some((player) => player.puuid === puuid || (player.gameName === gameName && player.tagLine === tagLine))} />;
}

/**
 * Calendario de actividad. Los dias recientes salen del detalle de las ultimas partidas (todas las colas);
 * los anteriores, del historial del bot, que solo conoce clasificatorias pero no le cuesta nada a Riot.
 */
async function Activity({ region, puuid }: { region: RegionId; puuid: string }) {
	const [activity, solo, flex] = await Promise.all([
		getActivity(region, puuid).catch(() => null),
		getLpSeries(puuid, 'RANKED_SOLO_5x5'),
		getLpSeries(puuid, 'RANKED_FLEX_SR'),
	]);
	const days = { ...activity?.days };
	const oldestDetailed = Object.keys(days).sort()[0];
	let fromBot = false;
	for (const [key, day] of Object.entries(rankedByDay([solo ?? [], flex ?? []]))) {
		if (oldestDetailed && key >= oldestDetailed) continue;
		days[key] = day;
		fromBot = true;
	}
	if (Object.keys(days).length === 0) return null;

	const recent = activity?.matches ? `Últimas ${activity.matches} partidas de todas las colas` : '';
	const source = [recent, fromBot ? 'antes de eso, solo clasificatorias (historial del bot)' : ''].filter(Boolean).join('; ');
	return <ActivityCalendar days={days} source={`${source}.`} now={Date.now()} />;
}


/**
 * Cuerpo del perfil en modo TFT: a la izquierda el rango con su grafico de LP y lo que mas usa;
 * a la derecha el historial. Recibe el PUUID de TFT, que no es el mismo que el de LoL.
 */
async function TftBody({ region, puuid, version }: { region: RegionId; puuid: string | null; version: string }) {
	if (!puuid) {
		return (
			<div className='mx-auto max-w-[1400px] px-4 pb-6 sm:px-6'>
				<StateMessage title='Sin datos de TFT' detail='No pudimos encontrar a este jugador con la key de Teamfight Tactics.' />
			</div>
		);
	}
	try {
		const [ranks, page, series] = await Promise.all([
			getTftRanks(region, puuid).catch(() => []),
			getTftMatchPage(region, puuid),
			getLpSeries(puuid, 'RANKED_TFT'),
		]);
		return (
			<div className='mx-auto grid max-w-[1400px] grid-cols-1 gap-5 px-4 pb-6 sm:px-6 xl:grid-cols-[320px_minmax(0,1fr)]'>
				<div className='contents xl:col-start-1 xl:row-start-1 xl:grid xl:content-start xl:gap-3'>
					<div className='order-1 grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1'>
						{ranks.length === 0 && <RankCard title='TFT Clasificatoria' rank={null} unavailable={false} />}
						{ranks.map((rank) => (
							<RankCard key={rank.queue} title={`TFT ${rank.queue}`} rank={{ ...rank, hotStreak: false }} unavailable={false}>
								{rank.queue === 'Clasificatoria' && series && <LpChart title='TFT' series={series} />}
							</RankCard>
						))}
					</div>
					<aside className='order-3 grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1'>
						<TftFavorites matches={page.matches} version={version} />
					</aside>
				</div>
				<section className='order-2 min-w-0 xl:col-start-2 xl:row-start-1'>
					<TftHistory key={page.matches[0]?.id ?? 'empty'} region={region} puuid={puuid} version={version} initial={page} />
				</section>
			</div>
		);
	} catch (error) {
		const { title, detail } = describeRiotError(error);
		return (
			<div className='mx-auto max-w-[1400px] px-4 pb-6 sm:px-6'>
				<StateMessage title={title} detail={detail} />
			</div>
		);
	}
}
