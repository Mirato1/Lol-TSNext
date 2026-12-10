'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { REGIONS, isRegion, profileHref, type RegionId } from '@/lib/regions';

const KEY = 'miratop:recent';
const LIMIT = 6;

interface Visit {
	region: RegionId;
	gameName: string;
	tagLine: string;
}

function readVisits(): Visit[] {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(
			(v): v is Visit =>
				typeof v?.gameName === 'string' && typeof v?.tagLine === 'string' && typeof v?.region === 'string' && isRegion(v.region),
		);
	} catch {
		return [];
	}
}

/** Guarda el perfil visitado. Se monta en la pagina de perfil y no dibuja nada. */
export function RememberVisit({ region, gameName, tagLine }: Visit) {
	useEffect(() => {
		const same = (v: Visit) => v.region === region && v.gameName === gameName && v.tagLine === tagLine;
		const next = [{ region, gameName, tagLine }, ...readVisits().filter((v) => !same(v))].slice(0, LIMIT);
		try {
			localStorage.setItem(KEY, JSON.stringify(next));
		} catch {
			/* almacenamiento bloqueado: no pasa nada */
		}
	}, [region, gameName, tagLine]);

	return null;
}

/** Accesos directos a los ultimos perfiles visitados en este navegador. */
export function RecentSearches() {
	const [visits, setVisits] = useState<Visit[]>([]);

	useEffect(() => setVisits(readVisits()), []);

	if (visits.length === 0) return null;

	return (
		<div className='mt-5 flex flex-wrap items-center gap-2'>
			<span className='text-sm text-muted'>Recientes</span>
			{visits.map((visit) => (
				<Link
					key={`${visit.region}:${visit.gameName}#${visit.tagLine}`}
					href={profileHref(visit.region, visit.gameName, visit.tagLine)}
					className='rounded-lg border border-line bg-surface px-2.5 py-1 text-sm transition-colors hover:border-accent'
				>
					{visit.gameName}
					<span className='ml-1.5 font-mono text-xs text-muted'>{REGIONS[visit.region].label}</span>
				</Link>
			))}
		</div>
	);
}
