import { ScalesIcon } from '@phosphor-icons/react/dist/ssr';
import Link from 'next/link';
import { championIcon } from '@/lib/assets';
import type { DuoRecord, DuoReport } from '@/lib/duos';
import { kdaRatio, timeAgo, winRate } from '@/lib/format';
import { compareHref, profileHref, type RegionId } from '@/lib/regions';
import { GameIcon } from '../game-icon';

interface DuosPanelProps {
	report: DuoReport;
	region: RegionId;
	/** Jugador del perfil, para el link al comparador. */
	player: { gameName: string; tagLine: string };
	version: string;
	now: number;
}

const rateTone = (rate: number) => (rate >= 60 ? 'text-win' : rate < 45 ? 'text-loss' : '');

function RecordTile({ label, record }: { label: string; record: DuoRecord }) {
	const rate = winRate(record.wins, record.games - record.wins);
	return (
		<div>
			<p className='kicker'>{label}</p>
			{record.games === 0 ? (
				<p className='text-2xl leading-tight font-bold text-muted'>—</p>
			) : (
				<p className={`text-2xl leading-tight font-bold tabular-nums ${rateTone(rate)}`}>{rate}%</p>
			)}
			<p className='text-xs text-muted tabular-nums'>
				{record.games} {record.games === 1 ? 'partida' : 'partidas'}
				{record.games > 0 && (
					<>
						{' '}
						· <span className='text-win'>{record.wins}V</span> <span className='text-loss'>{record.games - record.wins}D</span>
					</>
				)}
			</p>
		</div>
	);
}

function Champions({ ids, version, label }: { ids: string[]; version: string; label: string }) {
	return (
		// Ancho fijo de tres iconos: asi las columnas quedan alineadas aunque haya menos campeones.
		<div className='w-[5.75rem] min-w-0'>
			<p className='mb-1 truncate text-[11px] leading-none font-semibold text-muted'>{label}</p>
			<div className='flex gap-1'>
				{ids.map((id) => (
					<GameIcon key={id} src={championIcon(version, id)} alt={id} className='size-7 rounded' />
				))}
			</div>
		</div>
	);
}

/** Companeros frecuentes del jugador: record juntos, que campeones usa cada uno y cuando jugaron por ultima vez. */
export function DuosPanel({ report, region, player, version, now }: DuosPanelProps) {
	return (
		<div className='grid gap-3'>
			<section className='panel flex flex-wrap items-start gap-x-10 gap-y-4 p-4'>
				<RecordTile label='Con compañeros frecuentes' record={report.accompanied} />
				<RecordTile label='Sin ellos' record={report.alone} />
				<p className='max-w-[44ch] flex-1 basis-56 self-center text-xs leading-relaxed text-muted'>
					Sobre {report.games} partidas recientes. Un compañero frecuente es alguien con quien compartió equipo al menos dos veces.
				</p>
			</section>

			<ul className='grid gap-2'>
				{report.duos.map((duo) => {
					const rate = winRate(duo.wins, duo.games - duo.wins);
					return (
						<li key={duo.puuid} className='panel flex flex-wrap items-center gap-x-6 gap-y-3 p-3 sm:p-4'>
							<div className='min-w-0 flex-1 basis-full sm:basis-60'>
								<Link
									href={profileHref(region, duo.name, duo.tag)}
									prefetch={false}
									className='block truncate text-base leading-tight font-bold transition-colors hover:text-accent-hi'
								>
									{duo.name}
									<span className='ml-1 text-xs font-medium text-muted'>#{duo.tag}</span>
								</Link>
								<p className='mt-0.5 text-xs text-muted tabular-nums'>
									{duo.games} partidas · <span className='text-win'>{duo.wins}V</span> <span className='text-loss'>{duo.games - duo.wins}D</span> · juntos {timeAgo(duo.lastPlayed, now)}
								</p>
							</div>

							<Champions ids={duo.champions} version={version} label='Juega' />
							<Champions ids={duo.myChampions} version={version} label={player.gameName} />

							<div className='hidden w-20 sm:block'>
								<p className='text-sm font-bold tabular-nums'>{kdaRatio(duo.kills, duo.deaths, duo.assists)}</p>
								<p className='text-xs text-muted'>KDA juntos</p>
							</div>

							<div className='ml-auto flex items-center gap-3'>
								<p className={`w-14 text-right text-xl font-bold tabular-nums ${rateTone(rate)}`}>{rate}%</p>
								<Link
									href={compareHref({ region, ...player }, { region, gameName: duo.name, tagLine: duo.tag })}
									prefetch={false}
									aria-label={`Comparar con ${duo.name}`}
									title='Comparar'
									className='grid size-9 place-items-center rounded-md border border-line-strong text-muted transition-colors hover:border-accent/60 hover:text-accent-hi'
								>
									<ScalesIcon size={16} weight='bold' />
								</Link>
							</div>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
