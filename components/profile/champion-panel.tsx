import Image from 'next/image';
import { championIcon, championSplash, runeIcon, spellIcon } from '@/lib/assets';
import type { ChampionReport, Usage } from '@/lib/champion';
import { formatNumber, timeAgo, winRate } from '@/lib/format';
import type { MasteryInfo, RuneTree } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';
import { ItemIcon } from '../item-icon';

interface ChampionPanelProps {
	champion: { id: string; name: string; title: string };
	mastery: MasteryInfo | null;
	report: ChampionReport;
	/** Cuantas partidas recientes se revisaron para encontrar las de este campeon. */
	sample: number;
	version: string;
	runeTrees: RuneTree[];
	now: number;
}

const rateTone = (rate: number) => (rate >= 60 ? 'text-win' : rate < 45 ? 'text-loss' : '');

function UsageRecord({ usage }: { usage: Usage }) {
	const rate = winRate(usage.wins, usage.games - usage.wins);
	return (
		<div className='text-right'>
			<p className={`text-sm font-bold tabular-nums ${rateTone(rate)}`}>{rate}%</p>
			<p className='text-xs text-muted tabular-nums'>
				{usage.games} {usage.games === 1 ? 'partida' : 'partidas'}
			</p>
		</div>
	);
}

function ItemGrid({ items, version }: { items: (Usage & { id: number })[]; version: string }) {
	return (
		<ul className='mt-3 grid grid-cols-4 gap-x-2 gap-y-3'>
			{items.map((item) => {
				const rate = winRate(item.wins, item.games - item.wins);
				return (
					<li key={item.id} className='grid justify-items-center gap-1 text-center'>
						<ItemIcon version={version} id={item.id} className='size-10 rounded-md' />
						<p className='text-xs leading-tight tabular-nums'>
							<span className='font-bold'>{item.games}</span>
							<span className='text-muted'> · </span>
							<span className={`font-semibold ${rateTone(rate)}`}>{rate}%</span>
						</p>
					</li>
				);
			})}
		</ul>
	);
}

/** Cabecera y resumen de un campeon del jugador: maestria, objetos, runas y rivales de linea. */
export function ChampionPanel({ champion, mastery, report, sample, version, runeTrees, now }: ChampionPanelProps) {
	// Nombre de cada runa o rama a partir de la ruta de su icono.
	const runeNames = new Map<string, string>();
	for (const tree of runeTrees) {
		runeNames.set(tree.icon, tree.name);
		for (const rune of tree.slots.flat()) runeNames.set(rune.icon, rune.name);
	}

	const facts = [
		...(mastery
			? [
					{ label: 'Maestría', value: `Nivel ${mastery.level}` },
					{ label: 'Puntos', value: formatNumber(mastery.points) },
					{ label: 'Última vez', value: timeAgo(mastery.lastPlayed, now) },
				]
			: []),
		{ label: `En ${sample} revisadas`, value: `${report.games} ${report.games === 1 ? 'partida' : 'partidas'}` },
	];

	return (
		<div className='grid gap-3'>
			<section className='panel relative isolate overflow-hidden p-4 sm:p-5'>
				<div aria-hidden className='absolute inset-y-0 right-0 -z-10 w-full [mask-image:linear-gradient(to_left,black,transparent_85%)] sm:w-2/3'>
					<Image src={championSplash(champion.id)} alt='' fill sizes='(min-width: 640px) 700px, 100vw' className='object-cover object-[center_20%] opacity-45' />
				</div>
				<div className='flex items-center gap-4'>
					<GameIcon src={championIcon(version, champion.id)} alt='' eager className='size-16 rounded-lg ring-1 ring-line-strong sm:size-20' />
					<div className='min-w-0'>
						<h2 className='display truncate text-3xl font-black sm:text-4xl'>{champion.name}</h2>
						<p className='truncate text-sm text-fg/75 first-letter:uppercase'>{champion.title}</p>
					</div>
				</div>
				<dl className='mt-4 flex flex-wrap gap-x-8 gap-y-3'>
					{facts.map((fact) => (
						<div key={fact.label}>
							<dt className='kicker text-fg/70'>{fact.label}</dt>
							<dd className='text-lg leading-tight font-bold tabular-nums'>{fact.value}</dd>
						</div>
					))}
					{report.lp !== null && report.lp !== 0 && (
						<div>
							<dt className='kicker text-fg/70'>LP con este campeón</dt>
							<dd className={`text-lg leading-tight font-bold tabular-nums ${report.lp > 0 ? 'text-win' : 'text-loss'}`}>
								{report.lp > 0 ? '+' : ''}
								{report.lp} LP
							</dd>
						</div>
					)}
				</dl>
			</section>

			{report.games > 0 && (
				<div className='grid gap-3 md:grid-cols-2 xl:grid-cols-3'>
					<section className='panel p-4'>
						<h3 className='kicker'>Objetos que más arma</h3>
						{report.items.length === 0 ? (
							<p className='mt-3 text-sm text-muted'>Sin objetos completos en estas partidas.</p>
						) : (
							<ItemGrid items={report.items} version={version} />
						)}
						{report.boots.length > 0 && (
							<>
								<h4 className='mt-4 text-xs font-semibold text-fg/70'>Botas</h4>
								<ItemGrid items={report.boots} version={version} />
							</>
						)}
						<p className='mt-3 text-xs text-muted'>Partidas en las que lo tuvo y su winrate.</p>
					</section>

					<section className='panel p-4'>
						<h3 className='kicker'>Runas y hechizos</h3>
						<ul className='mt-3 grid gap-2.5'>
							{report.runes.map((rune) => (
								<li key={`${rune.keystone}|${rune.subStyle}`} className='flex items-center gap-3'>
									<div className='flex shrink-0 items-center gap-1'>
										<GameIcon src={runeIcon(rune.keystone)} alt='' className='size-9 rounded-full bg-black/50' />
										<GameIcon src={rune.subStyle && runeIcon(rune.subStyle)} alt='' className='size-6 rounded-full bg-transparent' />
									</div>
									<div className='min-w-0 flex-1'>
										<p className='truncate text-sm leading-tight font-semibold'>{runeNames.get(rune.keystone) ?? 'Runa clave'}</p>
										<p className='truncate text-xs text-muted'>{(rune.subStyle && runeNames.get(rune.subStyle)) || 'Sin rama secundaria'}</p>
									</div>
									<UsageRecord usage={rune} />
								</li>
							))}
							{report.spells.map((spell) => (
								<li key={spell.pair.join('|')} className='flex items-center gap-3'>
									<div className='flex flex-1 items-center gap-1'>
										{spell.pair.map((id) => (
											<GameIcon key={id} src={spellIcon(version, id)} alt='' className='size-8 rounded' />
										))}
									</div>
									<UsageRecord usage={spell} />
								</li>
							))}
						</ul>
					</section>

					<section className='panel p-4 md:col-span-2 xl:col-span-1'>
						<h3 className='kicker'>Rivales de línea</h3>
						{report.rivals.length === 0 ? (
							<p className='mt-3 text-sm text-muted'>Estas partidas son de modos sin líneas.</p>
						) : (
							<ul className='mt-3 grid gap-2.5 md:grid-cols-2 md:gap-x-6 xl:grid-cols-1'>
								{report.rivals.map((rival) => (
									<li key={rival.champion} className='flex items-center gap-3'>
										<GameIcon src={championIcon(version, rival.champion)} alt='' className='size-9 rounded-md' />
										<p className='min-w-0 flex-1 truncate text-sm font-semibold'>
											<span className='font-normal text-muted'>vs</span> {rival.champion}
										</p>
										<UsageRecord usage={rival} />
									</li>
								))}
							</ul>
						)}
					</section>
				</div>
			)}
		</div>
	);
}
