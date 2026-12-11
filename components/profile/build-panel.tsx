'use client';

import { CaretRightIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { SHARD_ROWS, STAT_SHARDS, championIcon, runeIcon, spellIcon } from '@/lib/assets';
import type { RegionId } from '@/lib/regions';
import type { BuildInfo, MatchSummary, PlayerLine, RuneTree } from '@/lib/riot/types';
import { GameIcon } from '../game-icon';
import { ItemIcon } from '../item-icon';
import { Tooltip } from '../tooltip';

interface BuildPanelProps {
	match: MatchSummary;
	region: RegionId;
	runeTrees: RuneTree[];
	version: string;
}

type BuildState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; build: BuildInfo };

const SKILL_KEYS = ['Q', 'W', 'E', 'R'];

/** Build de cualquiera de los diez jugadores: runas, compras por minuto y orden de habilidades. */
export function BuildPanel({ match, region, runeTrees, version }: BuildPanelProps) {
	const [selected, setSelected] = useState(match.me.puuid);
	// Lo ya pedido queda guardado para no repetir llamadas al cambiar de jugador.
	const [builds, setBuilds] = useState<Record<string, BuildState>>({});
	const player = match.players.find((p) => p.puuid === selected) ?? match.me;
	const state = builds[player.puuid] ?? { status: 'loading' };
	const teams = [...new Set(match.players.map((p) => p.teamId))];

	useEffect(() => {
		if (builds[player.puuid]) return;
		let alive = true;
		const query = new URLSearchParams({ region, match: match.id, puuid: player.puuid, champion: player.champion });
		fetch(`/api/build?${query}`)
			.then(async (res) => {
				const body: unknown = await res.json();
				if (!res.ok) throw new Error((body as { error?: string }).error ?? 'No pudimos traer la build.');
				return body as BuildInfo;
			})
			.then((build): BuildState => ({ status: 'ready', build }))
			.catch((cause): BuildState => ({ status: 'error', message: cause instanceof Error ? cause.message : 'No pudimos traer la build.' }))
			.then((next) => alive && setBuilds((current) => ({ ...current, [player.puuid]: next })));
		return () => {
			alive = false;
		};
	}, [builds, match.id, player.champion, player.puuid, region]);

	return (
		<div className='grid grid-cols-1 gap-6 p-4'>
			<div role='tablist' aria-label='Jugador' className='flex flex-wrap items-center gap-x-5 gap-y-2'>
				{teams.map((teamId) => (
					<div key={teamId} className='flex gap-1.5'>
						{match.players
							.filter((p) => p.teamId === teamId)
							.map((p) => (
								<PlayerTab key={p.puuid} player={p} active={p.puuid === player.puuid} version={version} onSelect={setSelected} />
							))}
					</div>
				))}
				<p className='text-sm'>
					<span className='font-bold'>{player.name || 'Bot'}</span>
					<span className='text-muted'> · {player.champion}</span>
				</p>
			</div>

			<div className='grid grid-cols-1 gap-x-10 gap-y-6 xl:grid-cols-[auto_minmax(0,1fr)] xl:gap-x-8'>
				<Section title='Runas'>
					<Runes player={player} runeTrees={runeTrees} />
				</Section>

				<div className='grid min-w-0 grid-cols-1 content-start gap-6'>
					<Section title='Objetos'>
						{state.status === 'loading' && <div className='skeleton h-12 w-full max-w-lg' />}
						{state.status === 'error' && <p className='text-sm text-muted'>{state.message}</p>}
						{state.status === 'ready' && <Purchases build={state.build} version={version} />}
					</Section>
					<Section title='Orden de habilidades'>
						{state.status === 'loading' && <div className='skeleton h-28 w-full max-w-lg' />}
						{state.status === 'error' && <p className='text-sm text-muted'>No disponible.</p>}
						{state.status === 'ready' && <SkillOrder build={state.build} version={version} />}
					</Section>
				</div>
			</div>
		</div>
	);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<section className='min-w-0'>
			<h3 className='kicker mb-3'>{title}</h3>
			{children}
		</section>
	);
}

function PlayerTab({
	player,
	active,
	version,
	onSelect,
}: {
	player: PlayerLine;
	active: boolean;
	version: string;
	onSelect: (puuid: string) => void;
}) {
	return (
		<button
			type='button'
			role='tab'
			aria-selected={active}
			aria-label={`Build de ${player.name || player.champion}`}
			title={player.name || player.champion}
			onClick={() => onSelect(player.puuid)}
			className={`rounded-md p-0.5 ring-2 transition-[opacity,box-shadow] ${
				active ? 'ring-accent-hi' : 'opacity-55 ring-transparent hover:opacity-100'
			}`}
		>
			<GameIcon src={championIcon(version, player.champion)} alt='' className='size-8 rounded' />
		</button>
	);
}

function RuneTip({ name, desc }: { name: string; desc?: string }) {
	return (
		<>
			<span className='block text-sm font-bold text-ember'>{name}</span>
			{desc && <span className='mt-1 block text-fg/80'>{desc}</span>}
		</>
	);
}

/** Los dos arboles y los fragmentos, solo con iconos. El detalle de cada runa esta en su tooltip. */
function Runes({ player, runeTrees }: { player: PlayerLine; runeTrees: RuneTree[] }) {
	const page = player.runes;
	const primary = runeTrees.find((tree) => tree.id === page?.primaryStyle);
	const secondary = runeTrees.find((tree) => tree.id === page?.subStyle);
	if (!page || !primary || !secondary) return <p className='text-sm text-muted'>Sin runas registradas en esta partida.</p>;

	return (
		<div className='flex flex-wrap gap-x-4 gap-y-6 sm:gap-x-6'>
			<TreeColumn tree={primary} slots={primary.slots} picked={page.primary} keystoneRow />
			<div className='grid content-start gap-6'>
				<TreeColumn tree={secondary} slots={secondary.slots.slice(1)} picked={page.sub} />
				<div className='grid w-[9.25rem] gap-3 px-3 sm:w-[11.5rem] sm:px-4'>
					{SHARD_ROWS.map((row, i) => (
						<div key={i} className='flex justify-around'>
							{row.map((id) => {
								const shard = STAT_SHARDS[id];
								const active = page.shards[i] === id;
								return (
									<Tooltip key={id} content={<RuneTip name={shard?.name ?? 'Fragmento'} />}>
										<span
											className={`grid size-8 place-items-center rounded-full border ${
												active ? 'border-ember bg-ember/15' : 'border-line opacity-30 grayscale'
											}`}
										>
											<GameIcon
												src={shard ? runeIcon(shard.icon) : null}
												alt={active ? (shard?.name ?? '') : ''}
												className='size-5 rounded-full bg-transparent'
											/>
										</span>
									</Tooltip>
								);
							})}
						</div>
					))}
				</div>
			</div>
		</div>
	);
}

function TreeColumn({
	tree,
	slots,
	picked,
	keystoneRow = false,
}: {
	tree: RuneTree;
	slots: RuneTree['slots'];
	picked: number[];
	keystoneRow?: boolean;
}) {
	return (
		<div className='w-[9.25rem] sm:w-[11.5rem]'>
			<p className='mb-4 flex items-center gap-2 text-sm font-bold'>
				<GameIcon src={runeIcon(tree.icon)} alt='' className='size-5 bg-transparent' />
				{tree.name}
			</p>
			<div className='grid gap-4'>
				{slots.map((slot, i) => {
					const big = keystoneRow && i === 0;
					return (
						<div key={i} className='flex items-center justify-around'>
							{slot.map((rune) => {
								const active = picked.includes(rune.id);
								return (
									<Tooltip key={rune.id} content={<RuneTip name={rune.name} desc={rune.desc} />}>
										<span
											className={`rounded-full transition-[opacity,filter] ${
												active ? 'ring-2 ring-ember ring-offset-2 ring-offset-[#120e11]' : 'opacity-25 grayscale hover:opacity-70'
											}`}
										>
											<GameIcon
												src={runeIcon(rune.icon)}
												alt={active ? rune.name : ''}
												className={`rounded-full bg-black/40 ${big ? 'size-9 sm:size-11' : 'size-8 sm:size-10'}`}
											/>
										</span>
									</Tooltip>
								);
							})}
						</div>
					);
				})}
			</div>
		</div>
	);
}

/** Compras agrupadas por minuto, en el orden en que se hicieron. */
function Purchases({ build, version }: { build: BuildInfo; version: string }) {
	if (build.purchases.length === 0) return <p className='text-sm text-muted'>Sin compras registradas.</p>;
	return (
		<ol className='flex flex-wrap items-start gap-x-1 gap-y-3'>
			{build.purchases.map((group, i) => (
				<li key={`${group.minute}-${i}`} className='flex items-start gap-1'>
					{i > 0 && <CaretRightIcon size={12} weight='bold' className='mt-2 text-muted' aria-hidden />}
					<div>
						<div className='flex gap-0.5 rounded-md bg-fg/[0.06] p-1'>
							{group.items.map((item, j) => (
								<ItemIcon key={j} version={version} id={item} className='size-7 rounded' />
							))}
						</div>
						<p className='mt-1 text-center text-[10px] text-muted tabular-nums'>{group.minute} min</p>
					</div>
				</li>
			))}
		</ol>
	);
}

/** Grilla de niveles: en que nivel se subio cada habilidad. */
function SkillOrder({ build, version }: { build: BuildInfo; version: string }) {
	if (build.skills.length === 0) return <p className='text-sm text-muted'>Sin datos de habilidades.</p>;
	return (
		<div className='overflow-x-auto'>
			<div className='grid w-max gap-[3px]'>
				{SKILL_KEYS.map((key, row) => {
					const spell = build.spells[row];
					return (
						<div key={key} className='flex items-center gap-[3px]'>
							<Tooltip content={<RuneTip name={spell ? `${key}: ${spell.name}` : key} />}>
								<GameIcon src={spell ? spellIcon(version, spell.icon.replace(/\.png$/, '')) : null} alt={spell?.name ?? key} className='size-6 rounded' />
							</Tooltip>
							<span className='w-4 text-center text-xs font-bold text-muted'>{key}</span>
							{build.skills.map((slot, level) => (
								<span
									key={level}
									className={`grid size-[1.375rem] place-items-center rounded text-[10px] font-bold tabular-nums ${
										slot === row + 1 ? (row === 3 ? 'bg-ember text-bg' : 'bg-accent text-white') : 'bg-fg/[0.05]'
									}`}
								>
									{slot === row + 1 ? level + 1 : ''}
								</span>
							))}
						</div>
					);
				})}
			</div>
		</div>
	);
}
