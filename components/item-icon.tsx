'use client';

import { useEffect, useState } from 'react';
import { itemIcon } from '@/lib/assets';
import { formatNumber } from '@/lib/format';
import type { ItemInfo } from '@/lib/riot/types';
import { GameIcon } from './game-icon';
import { Tooltip } from './tooltip';

// El catalogo se baja una sola vez por sesion, la primera vez que hace falta un tooltip.
let catalog: Promise<Record<string, ItemInfo>> | null = null;
const loadCatalog = () =>
	(catalog ??= fetch('/api/items')
		.then((res) => (res.ok ? (res.json() as Promise<Record<string, ItemInfo>>) : {}))
		.catch(() => ({})));

function ItemTip({ id }: { id: number }) {
	const [items, setItems] = useState<Record<string, ItemInfo> | null>(null);

	useEffect(() => {
		let alive = true;
		void loadCatalog().then((loaded) => alive && setItems(loaded));
		return () => {
			alive = false;
		};
	}, []);

	if (!items) return <span className='text-muted'>Cargando</span>;
	const item = items[id];
	if (!item) return <span className='text-muted'>Objeto {id}</span>;
	return (
		<>
			<span className='flex items-baseline justify-between gap-4'>
				<span className='text-sm font-bold text-ember'>{item.name}</span>
				{item.gold > 0 && <span className='text-muted tabular-nums'>{formatNumber(item.gold)} de oro</span>}
			</span>
			{item.desc && <span className='mt-1 block whitespace-pre-line text-fg/80'>{item.desc}</span>}
		</>
	);
}

interface ItemIconProps {
	version: string;
	/** Id del objeto; 0 es un hueco vacio. */
	id: number;
	className: string;
}

/** Icono de objeto con su nombre, precio y descripcion en un tooltip. */
export function ItemIcon({ version, id, className }: ItemIconProps) {
	if (!id) return <GameIcon src={null} alt='' className={className} />;
	return (
		<Tooltip content={<ItemTip id={id} />}>
			<GameIcon src={itemIcon(version, id)} alt='' className={className} />
		</Tooltip>
	);
}
