import { NextResponse } from 'next/server';
import { getItemMap, getVersion } from '@/lib/riot/ddragon';

/** Catalogo compacto de objetos para los tooltips. Se pide una sola vez, al primer hover. */
export async function GET() {
	try {
		const items = await getItemMap(await getVersion());
		return NextResponse.json(items, { headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } });
	} catch {
		return NextResponse.json({}, { status: 502 });
	}
}
