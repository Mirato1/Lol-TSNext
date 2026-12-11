'use client';

import Link from 'next/link';
import { createContext, useContext, useMemo, useState } from 'react';
import { championIcon } from '@/lib/assets';
import { csPerMinute, kdaRatio } from '@/lib/format';
import { profileHref, type RegionId } from '@/lib/regions';
import type { MatchSummary, PlayerLine } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';

/*
 * Las partidas cargadas viven en el historial (columna principal), pero la columna lateral
 * tambien las necesita para sus resumenes. Este contexto las comparte entre las dos.
 */
interface Store {
	matches: MatchSummary[];
	setMatches: (matches: MatchSummary[]) => void;
}

const ProfileContext = createContext<Store>({ matches: [], setMatches: () => {} });

export function ProfileStore({ children }: { children: React.ReactNode }) {
	const [matches, setMatches] = useState<MatchSummary[]>([]);
	const store = useMemo(() => ({ matches, setMatches }), [matches]);
	return <ProfileContext.Provider value={store}>{children}</ProfileContext.Provider>;
}

export const useProfileMatches = () => useContext(ProfileContext);

const percent = (wins: number, games: number) => Math.round((wins / Math.max(1, games)) * 100);

/** Rendimiento por campeon en las partidas cargadas. */
export function ChampionStats({ version, href }: { version: string; href: string }) {
	const { matches } = useProfileMatches();
	const played = matches.filter((m) => !m.remake);
	if (played.length === 0) return null;

	const byChampion = new Map<string, { games: number; wins: number; k: number; d: number; a: number; cs: number; seconds: number; lp: number | null }>();
	for (const m of played) {
		const s = byChampion.get(m.me.champion) ?? { games: 0, wins: 0, k: 0, d: 0, a: 0, cs: 0, seconds: 0, lp: null };
		byChampion.set(m.me.champion, {
			games: s.games + 1,
			wins: s.wins + Number(m.me.win),
			k: s.k + m.me.kills,
			d: s.d + m.me.deaths,
			a: s.a + m.me.assists,
			cs: s.cs + m.me.cs,
			seconds: s.seconds + m.duration,
			// LP sumado de las partidas donde el historial del bot permitio saberlo.
			lp: m.lp === undefined ? s.lp : (s.lp ?? 0) + m.lp,
		});
	}
	const rows = [...byChampion.entries()].sort((a, b) => b[1].games - a[1].games).slice(0, 7);

	return (
		<section className='panel p-4'>
			<h2 className='kicker'>Campeones recientes</h2>
			<p className='mt-0.5 text-xs text-muted'>En las {played.length} partidas cargadas</p>
			<ul className='mt-2 grid gap-0.5'>
				{rows.map(([champion, s]) => {
					const rate = percent(s.wins, s.games);
					return (
						<li key={champion}>
							{/* Cada fila lleva al detalle de ese campeon. */}
							<Link
								href={`${href}?campeon=${champion}`}
								scroll={false}
								prefetch={false}
								className='group -mx-2 flex items-center gap-3 rounded-md px-2 py-1 transition-colors hover:bg-fg/[0.06]'
							>
							<GameIcon src={championIcon(version, champion)} alt='' className='size-9 rounded-md' />
							<div className='min-w-0 flex-1'>
								<p className='truncate text-sm leading-tight font-semibold transition-colors group-hover:text-accent-hi'>{champion}</p>
								<p className='text-xs text-muted tabular-nums'>
									{kdaRatio(s.k, s.d, s.a)} KDA · {csPerMinute(s.cs, s.seconds)} CS/m
									{s.lp !== null && s.lp !== 0 && (
										<span className={`ml-1.5 font-bold ${s.lp > 0 ? 'text-win' : 'text-loss'}`}>
											{s.lp > 0 ? '+' : ''}
											{s.lp} LP
										</span>
									)}
								</p>
							</div>
							<div className='text-right'>
								<p className={`text-sm font-bold tabular-nums ${rate >= 60 ? 'text-win' : rate < 45 ? 'text-loss' : ''}`}>{rate}%</p>
								<p className='text-xs text-muted tabular-nums'>
									{s.games} {s.games === 1 ? 'partida' : 'partidas'}
								</p>
							</div>
							</Link>
						</li>
					);
				})}
			</ul>
		</section>
	);
}

/** Companeros de equipo que se repiten en las partidas cargadas. */
export function PlayedWith({ region, href }: { region: RegionId; href?: string }) {
	const { matches } = useProfileMatches();
	const byMate = new Map<string, { player: PlayerLine; games: number; wins: number }>();
	for (const m of matches) {
		if (m.remake) continue;
		for (const p of m.players) {
			if (p.teamId !== m.me.teamId || p.puuid === m.me.puuid || !p.name) continue;
			const mate = byMate.get(p.puuid) ?? { player: p, games: 0, wins: 0 };
			byMate.set(p.puuid, { player: p, games: mate.games + 1, wins: mate.wins + Number(m.me.win) });
		}
	}
	const mates = [...byMate.values()].filter((mate) => mate.games >= 2).sort((a, b) => b.games - a.games).slice(0, 8);
	if (mates.length === 0) return null;

	return (
		<section className='panel p-4'>
			<div className='flex items-center justify-between'>
				<h2 className='kicker'>Jugó con</h2>
				{href && (
					<Link href={href} scroll={false} className='text-xs font-semibold text-accent-hi hover:underline'>
						Ver todos
					</Link>
				)}
			</div>
			<ul className='mt-3 grid gap-px'>
				{mates.map(({ player, games, wins }) => {
					const rate = percent(wins, games);
					return (
						<li key={player.puuid}>
							<Link
								href={profileHref(region, player.name, player.tag)}
								prefetch={false}
								className='group -mx-2 flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-fg/[0.06]'
							>
								<span className='min-w-0 flex-1'>
									<span className='block truncate text-sm leading-tight font-semibold transition-colors group-hover:text-accent-hi' title={`${player.name}#${player.tag}`}>
										{player.name}
									</span>
									<span className='block text-xs text-muted tabular-nums'>
										{games} partidas · <span className='text-win'>{wins}V</span> <span className='text-loss'>{games - wins}D</span>
									</span>
								</span>
								<span className={`text-sm font-bold tabular-nums ${rate >= 60 ? 'text-win' : rate < 45 ? 'text-loss' : ''}`}>{rate}%</span>
							</Link>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
