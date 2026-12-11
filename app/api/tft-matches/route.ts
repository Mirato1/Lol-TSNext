import { NextResponse, type NextRequest } from 'next/server';
import { isRegion } from '@/lib/regions';
import { RiotError, describeRiotError } from '@/lib/riot/client';
import { getTftMatchPage } from '@/lib/tft/api';

const PUUID = /^[\w-]{40,100}$/;

/** Paginas siguientes del historial de TFT ("Cargar mas"). */
export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const region = params.get('region') ?? '';
	const puuid = params.get('puuid') ?? '';
	const start = Number(params.get('start') ?? '0');

	if (!isRegion(region) || !PUUID.test(puuid) || !Number.isInteger(start) || start < 0 || start > 900) {
		return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });
	}
	try {
		return NextResponse.json(await getTftMatchPage(region, puuid, start));
	} catch (error) {
		const status = error instanceof RiotError && error.status === 429 ? 429 : 502;
		return NextResponse.json({ error: describeRiotError(error).detail }, { status });
	}
}
