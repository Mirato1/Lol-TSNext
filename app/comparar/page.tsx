import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Ambient } from '@/components/ambient';
import { CompareForm, type CompareSide } from '@/components/compare/compare-form';
import { GameIcon } from '@/components/game-icon';
import { StateMessage } from '@/components/profile/state-message';
import { MY_ACCOUNTS } from '@/lib/accounts';
import { championIcon, profileIcon, tierCrest } from '@/lib/assets';
import { rankValue, sharedGames, summarizeRecent, type RecentStats } from '@/lib/compare';
import { formatCompact, tierLabel, winRate } from '@/lib/format';
import { REGIONS, compareHref, isRegion, parseRiotId, profileHref, type RegionId } from '@/lib/regions';
import { getAccount, getAnalysisMatches, getOverview, type PlayerOverview } from '@/lib/riot/api';
import { describeRiotError } from '@/lib/riot/client';
import { getVersion } from '@/lib/riot/ddragon';
import type { MatchSummary, RankInfo, RiotAccount } from '@/lib/riot/types';

export const metadata: Metadata = {
	title: 'Comparar jugadores',
	description: 'Compará dos jugadores de League of Legends lado a lado: rango, rendimiento reciente, campeones y maestría.',
};

type Query = Partial<Record<'a' | 'ra' | 'b' | 'rb', string | string[]>>;

interface Target {
	region: RegionId;
	gameName: string;
	tagLine: string;
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

function readSide(regionParam: string, riotIdParam: string): { side: CompareSide; target: Target | null } {
	const region = isRegion(regionParam) ? regionParam : 'las';
	const riotId = riotIdParam.trim();
	const parsed = riotId ? parseRiotId(riotId, region) : null;
	return { side: { region, riotId }, target: parsed ? { region, ...parsed } : null };
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<Query> }) {
	const query = await searchParams;
	const a = readSide(first(query.ra), first(query.a));
	const b = readSide(first(query.rb), first(query.b));
	const submitted = a.side.riotId !== '' || b.side.riotId !== '';
	const [mine, other] = MY_ACCOUNTS;

	return (
		<main className='mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14'>
			<Ambient champion='Aatrox' />
			<h1 className='rise display text-4xl font-black sm:text-6xl'>Comparar jugadores</h1>
			<p style={{ '--i': 1 } as React.CSSProperties} className='rise mt-3 max-w-[60ch] text-muted'>
				Poné dos Riot ID y miralos lado a lado: rango, rendimiento reciente, campeones y maestría.
			</p>

			<div style={{ '--i': 2 } as React.CSSProperties} className='rise mt-8'>
				<CompareForm
					a={a.side}
					b={b.side}
					// Un lado vacio no es un error: asi llega el link "Comparar" del perfil, con un solo jugador.
					invalid={{ a: a.side.riotId !== '' && a.target === null, b: b.side.riotId !== '' && b.target === null }}
				/>
				{!submitted && other && (
					<p className='mt-3 text-sm text-muted'>
						¿No sabés por dónde empezar?{' '}
						<Link href={compareHref(mine, other)} className='font-semibold text-accent-hi hover:underline'>
							Compará {mine.gameName} con {other.gameName}
						</Link>
						.
					</p>
				)}
			</div>

			{a.target && b.target && (
				<div className='mt-10'>
					<Suspense key={JSON.stringify([a.target, b.target])} fallback={<CompareSkeleton />}>
						<Comparison a={a.target} b={b.target} />
					</Suspense>
				</div>
			)}
		</main>
	);
}

function CompareSkeleton() {
	return (
		<div aria-busy='true' aria-label='Cargando comparación' className='grid gap-3'>
			<div className='skeleton h-28' />
			<div className='skeleton h-40' />
			<div className='skeleton h-96' />
		</div>
	);
}

interface Player {
	target: Target;
	account: RiotAccount;
	overview: PlayerOverview;
	matches: MatchSummary[];
	basis: 'ranked' | 'mixed' | 'all';
	recent: RecentStats | null;
}

async function loadPlayer(target: Target): Promise<Player | { target: Target; error: unknown }> {
	try {
		const account = await getAccount(target.region, target.gameName, target.tagLine);
		const [overview, sample] = await Promise.all([
			getOverview(target.region, account.puuid),
			// Sin partidas igual se comparan rango y maestria.
			getAnalysisMatches(target.region, account.puuid).catch(() => ({ matches: [] as MatchSummary[], basis: 'all' as const })),
		]);
		return { target, account, overview, matches: sample.matches, basis: sample.basis, recent: summarizeRecent(sample.matches) };
	} catch (error) {
		return { target, error };
	}
}

interface Row {
	label: string;
	a: number | null;
	b: number | null;
	format: (value: number) => string;
	lowerIsBetter?: boolean;
}

type Winner = 'a' | 'b' | null;

function winnerOf(a: number | null, b: number | null, lowerIsBetter = false): Winner {
	if (a === null || b === null || a === b) return null;
	return a > b !== lowerIsBetter ? 'a' : 'b';
}

const BASIS = { ranked: 'clasificatorias', mixed: 'clasificatorias y normales', all: 'todas las colas' } as const;

async function Comparison({ a: targetA, b: targetB }: { a: Target; b: Target }) {
	const [a, b, version] = await Promise.all([loadPlayer(targetA), loadPlayer(targetB), getVersion()]);

	const failed = [a, b].find((player) => 'error' in player);
	if (failed && 'error' in failed) {
		const { title, detail } = describeRiotError(failed.error);
		const { gameName, tagLine, region } = failed.target;
		return <StateMessage title={title} detail={`${gameName}#${tagLine} en ${REGIONS[region].label}. ${detail}`} />;
	}
	if ('error' in a || 'error' in b) return null;
	if (a.account.puuid === b.account.puuid) {
		return <StateMessage title='Es el mismo jugador' detail='Elegí dos jugadores distintos para poder compararlos.' />;
	}

	const ra = a.recent;
	const rb = b.recent;
	const pick = (stats: RecentStats | null, value: (stats: RecentStats) => number) => (stats ? value(stats) : null);
	const decimals = (digits: number) => (value: number) => value.toFixed(digits);
	const percent = (value: number) => `${Math.round(value * 100)}%`;
	const rounded = (value: number) => `${Math.round(value)}`;

	const rows: Row[] = [
		{ label: 'Victorias', a: pick(ra, (s) => s.wins / s.games), b: pick(rb, (s) => s.wins / s.games), format: percent },
		{ label: 'KDA', a: pick(ra, (s) => s.kda), b: pick(rb, (s) => s.kda), format: decimals(2) },
		{ label: 'Kills', a: pick(ra, (s) => s.kills), b: pick(rb, (s) => s.kills), format: decimals(1) },
		{ label: 'Muertes', a: pick(ra, (s) => s.deaths), b: pick(rb, (s) => s.deaths), format: decimals(1), lowerIsBetter: true },
		{ label: 'Asistencias', a: pick(ra, (s) => s.assists), b: pick(rb, (s) => s.assists), format: decimals(1) },
		{ label: 'Participación', a: pick(ra, (s) => s.kp), b: pick(rb, (s) => s.kp), format: percent },
		{ label: 'CS por minuto', a: pick(ra, (s) => s.csMin), b: pick(rb, (s) => s.csMin), format: decimals(1) },
		{ label: 'Daño por minuto', a: pick(ra, (s) => s.damageMin), b: pick(rb, (s) => s.damageMin), format: rounded },
		{ label: 'Oro por minuto', a: pick(ra, (s) => s.goldMin), b: pick(rb, (s) => s.goldMin), format: rounded },
		{ label: 'Visión por minuto', a: pick(ra, (s) => s.visionMin), b: pick(rb, (s) => s.visionMin), format: decimals(2) },
		{ label: 'Nota media', a: pick(ra, (s) => s.score), b: pick(rb, (s) => s.score), format: rounded },
	];

	const queues = [
		{ label: 'Solo/Duo', a: a.overview.ranks?.solo ?? null, b: b.overview.ranks?.solo ?? null },
		{ label: 'Flex', a: a.overview.ranks?.flex ?? null, b: b.overview.ranks?.flex ?? null },
	].map((queue) => ({
		...queue,
		// Solo hay ganador si los dos estan clasificados en esa cola.
		winner: queue.a && queue.b ? winnerOf(rankValue(queue.a), rankValue(queue.b)) : null,
	}));

	// Marcador: cuantas categorias gana cada uno.
	const winners = [...rows.map((row) => winnerOf(row.a, row.b, row.lowerIsBetter)), ...queues.map((queue) => queue.winner)];
	const tally = { a: winners.filter((w) => w === 'a').length, b: winners.filter((w) => w === 'b').length };

	const shared = sharedGames(a.matches, b.account.puuid);
	const players = [a, b] as const;

	return (
		<div className='grid gap-3'>
			{/* Encabezado: los dos jugadores y el marcador. */}
			<section className='panel grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 p-4 sm:gap-6 sm:p-6'>
				<PlayerHead player={a} version={version} leading={tally.a > tally.b} />
				<div className='text-center'>
					<p className='display text-2xl font-black tabular-nums sm:text-4xl'>
						<span className={tally.a > tally.b ? 'text-win' : ''}>{tally.a}</span>
						<span className='mx-1.5 text-muted sm:mx-2.5'>:</span>
						<span className={tally.b > tally.a ? 'text-win' : ''}>{tally.b}</span>
					</p>
					<p className='kicker mt-1'>Categorías</p>
				</div>
				<PlayerHead player={b} version={version} leading={tally.b > tally.a} mirrored />
			</section>

			{shared.games > 0 && (
				<p className='panel px-4 py-3 text-center text-sm text-fg/80'>
					Coincidieron en <strong className='text-fg'>{shared.games}</strong> de las últimas partidas de {a.account.gameName}
					{shared.together > 0 && (
						<>
							{' '}
							· juntos: <strong className='text-fg'>{shared.togetherWins}V {shared.together - shared.togetherWins}D</strong>
						</>
					)}
					{shared.against > 0 && (
						<>
							{' '}
							· enfrentados: {a.account.gameName} ganó <strong className='text-fg'>{shared.againstWins} de {shared.against}</strong>
						</>
					)}
				</p>
			)}

			<section className='panel p-4 sm:p-6'>
				<h2 className='kicker'>Clasificatoria</h2>
				<div className='mt-3 grid gap-4'>
					{queues.map((queue) => (
						<div key={queue.label} className='grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3'>
							<RankCell rank={queue.a} unavailable={a.overview.ranks === null} won={queue.winner === 'a'} />
							<p className='w-16 text-center text-xs font-semibold text-muted sm:w-24 sm:text-sm'>{queue.label}</p>
							<RankCell rank={queue.b} unavailable={b.overview.ranks === null} won={queue.winner === 'b'} mirrored />
						</div>
					))}
				</div>
			</section>

			<section className='panel p-4 sm:p-6'>
				<h2 className='kicker'>Rendimiento reciente</h2>
				<div className='mt-0.5 grid grid-cols-2 gap-3 text-xs text-muted'>
					{players.map((player, i) => (
						<p key={player.account.puuid} className={i === 1 ? 'text-right' : ''}>
							{player.recent ? `${player.recent.games} partidas · ${BASIS[player.basis]}` : 'Sin partidas recientes'}
						</p>
					))}
				</div>
				{ra || rb ? (
					<div className='mt-4 grid gap-4'>
						{rows.map((row) => (
							<StatRow key={row.label} row={row} />
						))}
					</div>
				) : (
					<p className='mt-4 text-sm text-muted'>Ninguno de los dos tiene partidas recientes para comparar.</p>
				)}
			</section>

			<div className='grid gap-3 sm:grid-cols-2'>
				{players.map((player) => (
					<section key={player.account.puuid} className='panel p-4'>
						<h2 className='kicker'>Campeones de {player.account.gameName}</h2>
						{player.recent && (
							<>
								<p className='mt-3 text-xs font-semibold text-fg/70'>Más jugados en la muestra</p>
								<ul className='mt-2 grid gap-2.5'>
									{player.recent.champions.map((champion) => {
										const rate = winRate(champion.wins, champion.games - champion.wins);
										return (
											<li key={champion.champion} className='flex items-center gap-3'>
												<GameIcon src={championIcon(version, champion.champion)} alt='' className='size-9 rounded-md' />
												<div className='min-w-0 flex-1'>
													<p className='truncate text-sm leading-tight font-semibold'>{champion.champion}</p>
													<p className='text-xs text-muted tabular-nums'>
														{champion.games} {champion.games === 1 ? 'partida' : 'partidas'}
													</p>
												</div>
												<p className={`text-sm font-bold tabular-nums ${rate >= 60 ? 'text-win' : rate < 45 ? 'text-loss' : ''}`}>{rate}%</p>
											</li>
										);
									})}
								</ul>
							</>
						)}
						{player.overview.masteries.length > 0 && (
							<>
								<p className='mt-4 text-xs font-semibold text-fg/70'>Mayor maestría</p>
								<ul className='mt-2 grid gap-2.5'>
									{player.overview.masteries.slice(0, 4).map((mastery) => (
										<li key={mastery.champion} className='flex items-center gap-3'>
											<GameIcon src={championIcon(version, mastery.champion)} alt='' className='size-9 rounded-md' />
											<div className='min-w-0 flex-1'>
												<p className='truncate text-sm leading-tight font-semibold'>{mastery.name}</p>
												<p className='text-xs text-muted'>Nivel {mastery.level}</p>
											</div>
											<p className='text-sm font-bold tabular-nums'>{formatCompact(mastery.points)}</p>
										</li>
									))}
								</ul>
							</>
						)}
						{!player.recent && player.overview.masteries.length === 0 && <p className='mt-3 text-sm text-muted'>Sin datos de campeones.</p>}
					</section>
				))}
			</div>

			<p className='text-xs text-muted'>
				El marcador cuenta en cuántas categorías va adelante cada uno. La nota media es una métrica propia: 50 es el promedio del lobby.
			</p>
		</div>
	);
}

function PlayerHead({ player, version, leading, mirrored = false }: { player: Player; version: string; leading: boolean; mirrored?: boolean }) {
	const { account, overview, target } = player;
	return (
		<Link
			href={profileHref(target.region, account.gameName, account.tagLine)}
			className={`group flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:gap-4 ${mirrored ? 'sm:flex-row-reverse sm:text-right' : 'sm:text-left'}`}
		>
			<GameIcon
				src={profileIcon(version, overview.summoner.profileIconId)}
				alt=''
				eager
				className={`size-14 rounded-lg ring-1 sm:size-20 ${leading ? 'ring-win' : 'ring-line-strong'}`}
			/>
			<div className='max-w-full min-w-0'>
				<p className='truncate text-lg leading-tight font-bold group-hover:text-accent-hi sm:text-2xl'>{account.gameName}</p>
				<p className='truncate text-xs text-muted'>
					#{account.tagLine} · {REGIONS[target.region].label} · Nivel {overview.summoner.summonerLevel}
				</p>
			</div>
		</Link>
	);
}

function RankCell({ rank, unavailable, won, mirrored = false }: { rank: RankInfo | null; unavailable: boolean; won: boolean; mirrored?: boolean }) {
	return (
		<div className={`flex min-w-0 items-center gap-2.5 ${mirrored ? 'flex-row-reverse text-right' : ''}`}>
			<GameIcon
				src={tierCrest(rank?.tier ?? 'unranked')}
				alt=''
				eager
				className={`size-10 bg-transparent object-contain sm:size-12 ${rank ? '' : 'opacity-50'}`}
			/>
			<div className='min-w-0'>
				<p className={`truncate text-sm leading-tight font-bold sm:text-base ${won ? 'text-win' : rank ? '' : 'text-fg/70'}`}>
					{rank ? tierLabel(rank.tier, rank.division) : unavailable ? 'No disponible' : 'Sin clasificar'}
				</p>
				{rank && (
					<p className='truncate text-xs text-muted tabular-nums'>
						{rank.lp} LP · {winRate(rank.wins, rank.losses)}%
					</p>
				)}
			</div>
		</div>
	);
}

/** Una estadistica enfrentada: valor de cada lado y una barra que crece desde el centro. */
function StatRow({ row }: { row: Row }) {
	const winner = winnerOf(row.a, row.b, row.lowerIsBetter);
	const max = Math.max(row.a ?? 0, row.b ?? 0) || 1;
	const value = (side: 'a' | 'b') => {
		const raw = row[side];
		return (
			<p className={`text-base tabular-nums sm:text-lg ${side === 'b' ? 'text-right' : ''} ${winner === side ? 'font-bold text-win' : 'font-semibold text-fg/75'}`}>
				{raw === null ? '—' : row.format(raw)}
			</p>
		);
	};
	const bar = (side: 'a' | 'b') => (
		<div className={`flex h-1.5 flex-1 overflow-hidden rounded-full bg-fg/[0.07] ${side === 'a' ? 'justify-end' : ''}`}>
			<div className={`rounded-full ${winner === side ? 'bg-win' : 'bg-fg/30'}`} style={{ width: `${((row[side] ?? 0) / max) * 100}%` }} />
		</div>
	);

	return (
		<div>
			<div className='grid grid-cols-[1fr_auto_1fr] items-baseline gap-3'>
				{value('a')}
				<p className='text-xs font-semibold text-muted sm:text-sm'>{row.label}</p>
				{value('b')}
			</div>
			<div aria-hidden className='mt-1.5 flex gap-1'>
				{bar('a')}
				{bar('b')}
			</div>
		</div>
	);
}
