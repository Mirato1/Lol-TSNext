import { NextResponse, type NextRequest } from 'next/server';
import { isRegion } from '@/lib/regions';
import { attachLp } from '@/lib/lp';
import { getMatchPage } from '@/lib/riot/api';
import { RiotError, describeRiotError } from '@/lib/riot/client';

const PUUID = /^[\w-]{40,100}$/;

/** Paginas siguientes del historial ("Cargar mas"). La primera pagina la renderiza el servidor. */
export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const region = params.get('region') ?? '';
	const puuid = params.get('puuid') ?? '';
	const start = Number(params.get('start') ?? '0');
	const queueParam = params.get('queue');
	const queue = queueParam === null ? undefined : Number(queueParam);

	const validStart = Number.isInteger(start) && start >= 0 && start <= 900;
	const validQueue = queue === undefined || (Number.isInteger(queue) && queue >= 0 && queue <= 5000);
	if (!isRegion(region) || !PUUID.test(puuid) || !validStart || !validQueue) {
		return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });
	}

	try {
		const page = await getMatchPage(region, puuid, start, queue);
		await attachLp(page.matches, puuid);
		return NextResponse.json(page);
	} catch (error) {
		const status = error instanceof RiotError ? error.status : 500;
		return NextResponse.json({ error: describeRiotError(error).detail }, { status: status === 429 ? 429 : 502 });
	}
}
