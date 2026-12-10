import { NextResponse, type NextRequest } from 'next/server';
import { isRegion } from '@/lib/regions';
import { getBuild } from '@/lib/riot/api';
import { RiotError, describeRiotError } from '@/lib/riot/client';

/** Compras y orden de habilidades de un jugador en una partida. Se pide al abrir la pestaña Build. */
export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const region = params.get('region') ?? '';
	const match = params.get('match') ?? '';
	const puuid = params.get('puuid') ?? '';
	const champion = params.get('champion') ?? '';

	const valid =
		isRegion(region) && /^[A-Z0-9]{2,5}_\d{5,14}$/.test(match) && /^[\w-]{40,100}$/.test(puuid) && /^[A-Za-z]{2,30}$/.test(champion);
	if (!valid || !isRegion(region)) return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });

	try {
		const build = await getBuild(region, match, puuid, champion);
		return NextResponse.json(build, { headers: { 'Cache-Control': 'public, max-age=86400' } });
	} catch (error) {
		const status = error instanceof RiotError && error.status === 429 ? 429 : 502;
		return NextResponse.json({ error: describeRiotError(error).detail }, { status });
	}
}
