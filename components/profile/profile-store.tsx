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
export function ChampionStats({ version }: { version: string }) {
	const { matches } = useProfileMatches();
	const played = matches.filter((m) => !m.remake);
	if (played.length === 0) return null;

	const byChampion = new Map<string, { games: number; wins: number; k: number; d: number; a: number; cs: number; seconds: number }>();
	for (const m of played) {
		const s = byChampion.get(m.me.champion) ?? { games: 0, wins: 0, k: 0, d: 0, a: 0, cs: 0, seconds: 0 };
		byChampion.set(m.me.champion, {
			games: s.games + 1,
			wins: s.wins + Number(m.me.win),
			k: s.k + m.me.kills,
			d: s.d + m.me.deaths,
			a: s.a + m.me.assists,
			cs: s.cs + m.me.cs,
			seconds: s.seconds + m.duration,
		});
	}
	const rows = [...byChampion.entries()].sort((a, b) => b[1].games - a[1].games).slice(0, 7);

	return (
		<section className='panel p-4'>
			<h2 className='kicker'>Campeones recientes</h2>
			<p className='mt-0.5 text-xs text-muted'>En las {played.length} partidas cargadas</p>
			<ul className='mt-3 grid gap-2.5'>
				{rows.map(([champion, s]) => {
					const rate = percent(s.wins, s.games);
					return (
						<li key={champion} className='flex items-center gap-3'>
							<GameIcon src={championIcon(version, champion)} alt='' className='size-9 rounded-md' />
							<div className='min-w-0 flex-1'>
								<p className='truncate text-sm leading-tight font-semibold'>{champion}</p>
								<p className='text-xs text-muted tabular-nums'>
									{kdaRatio(s.k, s.d, s.a)} KDA · {csPerMinute(s.cs, s.seconds)} CS/m
								</p>
							</div>
							<div className='text-right'>
								<p className={`text-sm font-bold tabular-nums ${rate >= 60 ? 'text-win' : rate < 45 ? 'text-loss' : ''}`}>{rate}%</p>
								<p className='text-xs text-muted tabular-nums'>
									{s.games} {s.games === 1 ? 'partida' : 'partidas'}
								</p>
							</div>
						</li>
					);
				})}
			</ul>
		</section>
	);
}

/** Companeros de equipo que se repiten en las partidas cargadas. */
export function PlayedWith({ region }: { region: RegionId }) {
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
			<h2 className='kicker'>Jugó con</h2>
			<table className='mt-3 w-full text-sm'>
				<thead>
					<tr className='text-left text-[11px] text-muted'>
						<th className='pb-1.5 font-medium'>Jugador</th>
						<th className='pb-1.5 text-center font-medium'>Partidas</th>
						<th className='pb-1.5 text-center font-medium'>V - D</th>
						<th className='pb-1.5 text-right font-medium'>WR</th>
					</tr>
				</thead>
				<tbody>
					{mates.map(({ player, games, wins }) => (
						<tr key={player.puuid} className='border-t border-line tabular-nums'>
							<td className='max-w-0 py-1.5 pr-2'>
								<Link
									href={profileHref(region, player.name, player.tag)}
									prefetch={false}
									className='block truncate font-semibold transition-colors hover:text-accent-hi'
								>
									{player.name}
								</Link>
							</td>
							<td className='py-1.5 text-center text-muted'>{games}</td>
							<td className='py-1.5 text-center'>
								<span className='text-win'>{wins}</span> - <span className='text-loss'>{games - wins}</span>
							</td>
							<td className='py-1.5 text-right font-bold'>{percent(wins, games)}%</td>
						</tr>
					))}
				</tbody>
			</table>
		</section>
	);
}
