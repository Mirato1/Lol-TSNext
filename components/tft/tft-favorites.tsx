import type { TftMatchSummary } from '@/lib/tft/types';
import { GameIcon } from '../game-icon';

const DDRAGON = 'https://ddragon.leagueoflegends.com/cdn';

interface Tally {
	name: string;
	icon: string | null;
	games: number;
	placements: number;
}

function tally(matches: TftMatchSummary[], pick: (match: TftMatchSummary) => { id: string; name: string; icon: string | null }[]): Tally[] {
	const counts = new Map<string, Tally>();
	for (const match of matches) {
		// Una unidad repetida en el tablero cuenta una sola vez por partida.
		const seen = new Set<string>();
		for (const entry of pick(match)) {
			if (seen.has(entry.id)) continue;
			seen.add(entry.id);
			const current = counts.get(entry.id) ?? { name: entry.name, icon: entry.icon, games: 0, placements: 0 };
			counts.set(entry.id, { ...current, games: current.games + 1, placements: current.placements + match.me.placement });
		}
	}
	return [...counts.values()].sort((a, b) => b.games - a.games || a.placements / a.games - b.placements / b.games).slice(0, 6);
}

function List({ title, rows, version, group, invert }: { title: string; rows: Tally[]; version: string; group: string; invert?: boolean }) {
	if (rows.length === 0) return null;
	return (
		<section className='panel p-4'>
			<h2 className='kicker'>{title}</h2>
			<ul className='mt-3 grid gap-2.5'>
				{rows.map((row) => (
					<li key={row.name} className='flex items-center gap-3'>
						<GameIcon
							src={row.icon ? `${DDRAGON}/${version}/img/${group}/${row.icon}` : null}
							alt=''
							className={`size-9 rounded-md ${invert ? 'bg-fg/10 p-1.5 brightness-0 invert' : ''}`}
						/>
						<p className='min-w-0 flex-1 truncate text-sm font-semibold'>{row.name}</p>
						<div className='text-right'>
							<p className='text-sm font-bold tabular-nums'>{(row.placements / row.games).toFixed(1)}</p>
							<p className='text-xs text-muted tabular-nums'>
								{row.games} {row.games === 1 ? 'partida' : 'partidas'}
							</p>
						</div>
					</li>
				))}
			</ul>
		</section>
	);
}

/** Unidades y sinergias que mas uso el jugador en las partidas cargadas, con su puesto promedio. */
export function TftFavorites({ matches, version }: { matches: TftMatchSummary[]; version: string }) {
	if (matches.length === 0) return null;
	return (
		<>
			<List title={`Unidades más usadas (últimas ${matches.length})`} rows={tally(matches, (m) => m.me.units)} version={version} group='tft-champion' />
			<List title='Sinergias más usadas' rows={tally(matches, (m) => m.me.traits)} version={version} group='tft-trait' invert />
		</>
	);
}
