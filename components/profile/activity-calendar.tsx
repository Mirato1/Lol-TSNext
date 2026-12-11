import type { ActivityDay } from '@/lib/riot/api';
import { Tooltip } from '../tooltip';

const WEEKS = 12;
const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = 'America/Argentina/Buenos_Aires';
const KEY = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });
const LABEL = new Intl.DateTimeFormat('es-AR', { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' });
const WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, weekday: 'short' });
const MONTH = new Intl.DateTimeFormat('es-AR', { timeZone: TIME_ZONE, month: 'short' });
const WEEKDAY_INDEX: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/** Color por resultado neto del dia; intensidad por cantidad de partidas. */
function cellClass(day: ActivityDay | undefined): string {
	if (!day) return 'bg-fg/[0.06]';
	const games = day.wins + day.losses;
	const net = day.wins - day.losses;
	const level = games >= 4 ? 2 : games >= 2 ? 1 : 0;
	if (net > 0) return ['bg-win/40', 'bg-win/70', 'bg-win'][level] ?? 'bg-win';
	if (net < 0) return ['bg-loss/40', 'bg-loss/70', 'bg-loss'][level] ?? 'bg-loss';
	return ['bg-fg/25', 'bg-fg/40', 'bg-fg/60'][level] ?? 'bg-fg/40';
}

interface ActivityCalendarProps {
	days: Record<string, ActivityDay>;
	/** Aclaracion de donde salen los datos, para el pie de la tarjeta. */
	source: string;
	/** Llega del servidor para que el calculo de dias no dependa de cuando se hidrata. */
	now: number;
}

/** Calendario de las ultimas 12 semanas: una columna por semana (lunes arriba) y una celda por dia. */
export function ActivityCalendar({ days, source, now }: ActivityCalendarProps) {
	// Se retrocede hasta el lunes de la semana actual y de ahi 11 semanas mas.
	const todayIndex = WEEKDAY_INDEX[WEEKDAY.format(now)] ?? 0;
	const firstDay = now - (todayIndex + (WEEKS - 1) * 7) * DAY_MS;

	const weeks = Array.from({ length: WEEKS }, (_, week) =>
		Array.from({ length: 7 }, (_, weekday) => {
			const at = firstDay + (week * 7 + weekday) * DAY_MS;
			return { at, key: KEY.format(at), future: at > now };
		}),
	);

	const shown = weeks.flat().flatMap((cell) => (days[cell.key] ? [days[cell.key] as ActivityDay] : []));
	const wins = shown.reduce((sum, day) => sum + day.wins, 0);
	const losses = shown.reduce((sum, day) => sum + day.losses, 0);

	return (
		<section className='panel p-4'>
			<div className='flex items-baseline justify-between'>
				<h2 className='kicker'>Actividad</h2>
				<p className='text-xs text-muted tabular-nums'>
					{shown.length} días · <span className='text-win'>{wins}V</span> <span className='text-loss'>{losses}D</span>
				</p>
			</div>

			<div className='mt-3 flex gap-1'>
				{weeks.map((week, i) => {
					const first = week[0];
					const previous = weeks[i - 1]?.[0];
					// El mes se rotula en la primera semana que lo muestra.
					const month = first && (!previous || MONTH.format(previous.at) !== MONTH.format(first.at)) ? MONTH.format(first.at) : '';
					return (
						<div key={first?.key ?? i} className='grid flex-1 gap-1'>
							<p className='h-3 text-[9px] leading-3 text-muted capitalize'>{month.replace('.', '')}</p>
							{week.map((cell) => {
								if (cell.future) return <span key={cell.key} className='aspect-square' />;
								const day = days[cell.key];
								const games = day ? day.wins + day.losses : 0;
								return (
									<Tooltip
										key={cell.key}
										className='aspect-square'
										content={
											<>
												<span className='block font-bold capitalize'>{LABEL.format(cell.at)}</span>
												{day ? (
													<span className='mt-0.5 block tabular-nums'>
														{games} {games === 1 ? 'partida' : 'partidas'} · <span className='font-bold text-win'>{day.wins}V</span>{' '}
														<span className='font-bold text-loss'>{day.losses}D</span>
													</span>
												) : (
													<span className='mt-0.5 block text-muted'>Sin partidas</span>
												)}
											</>
										}
									>
										<span className={`size-full rounded-[3px] ${cellClass(day)}`} />
									</Tooltip>
								);
							})}
						</div>
					);
				})}
			</div>

			<p className='mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted'>
				<span className='flex items-center gap-1.5'>
					<span className='size-2.5 rounded-[3px] bg-win' /> Día ganador
				</span>
				<span className='flex items-center gap-1.5'>
					<span className='size-2.5 rounded-[3px] bg-loss' /> Día perdedor
				</span>
			</p>
			<p className='mt-1.5 text-[11px] leading-snug text-muted'>{source}</p>
		</section>
	);
}
