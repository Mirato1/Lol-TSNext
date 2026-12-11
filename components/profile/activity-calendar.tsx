import type { ActivityDay } from '@/lib/riot/api';

const WEEKS = 12;
const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = 'America/Argentina/Buenos_Aires';
const KEY = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });
const LABEL = new Intl.DateTimeFormat('es-AR', { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' });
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

/**
 * Calendario de las ultimas 12 semanas, una celda por dia y una columna por semana (lunes arriba).
 * `now` llega del servidor para que el calculo de dias no dependa de cuando se hidrata.
 */
export function ActivityCalendar({ days, matches, now }: { days: Record<string, ActivityDay>; matches: number; now: number }) {
	// Se retrocede hasta el lunes de la semana actual y de ahi 11 semanas mas.
	const todayIndex = WEEKDAY_INDEX[WEEKDAY.format(now)] ?? 0;
	const firstDay = now - (todayIndex + (WEEKS - 1) * 7) * DAY_MS;

	const weeks = Array.from({ length: WEEKS }, (_, week) =>
		Array.from({ length: 7 }, (_, weekday) => {
			const at = firstDay + (week * 7 + weekday) * DAY_MS;
			return { at, key: KEY.format(at), future: at > now };
		}),
	);

	const active = Object.values(days);
	const wins = active.reduce((sum, day) => sum + day.wins, 0);
	const losses = active.reduce((sum, day) => sum + day.losses, 0);

	return (
		<section className='panel p-4'>
			<div className='flex items-baseline justify-between'>
				<h2 className='kicker'>Actividad</h2>
				<p className='text-xs text-muted tabular-nums'>
					{active.length} días · <span className='text-win'>{wins}V</span> <span className='text-loss'>{losses}D</span>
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
								const day = days[cell.key];
								const label = day ? `${LABEL.format(cell.at)}: ${day.wins}V ${day.losses}D` : `${LABEL.format(cell.at)}: sin partidas`;
								return (
									<span
										key={cell.key}
										title={cell.future ? undefined : label}
										aria-label={cell.future ? undefined : label}
										role={cell.future ? undefined : 'img'}
										className={`aspect-square rounded-[3px] ${cell.future ? 'opacity-0' : cellClass(day)}`}
									/>
								);
							})}
						</div>
					);
				})}
			</div>

			<p className='mt-3 flex items-center gap-1.5 text-[11px] text-muted'>
				<span className='size-2.5 rounded-[3px] bg-win' /> Día ganador
				<span className='ml-2 size-2.5 rounded-[3px] bg-loss' /> Día perdedor
				<span className='ml-auto'>Últimas {matches} partidas</span>
			</p>
		</section>
	);
}
