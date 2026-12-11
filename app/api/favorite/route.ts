import { NextResponse, type NextRequest } from 'next/server';
import { recentResults, type RecentResult } from '@/lib/accounts';
import { isRegion, parseRiotId } from '@/lib/regions';
import { getAccount, getMatchPage, getOverview, type PlayerOverview } from '@/lib/riot/api';
import { RiotError, describeRiotError } from '@/lib/riot/client';

export interface FavoriteCard {
	gameName: string;
	tagLine: string;
	overview: PlayerOverview;
	recent: RecentResult[];
}

/** Datos de la tarjeta de un favorito en el home. Los favoritos viven en el navegador, asi que se piden desde el cliente. */
export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const region = params.get('region') ?? '';
	const riotId = isRegion(region) ? parseRiotId(`${params.get('name') ?? ''}#${params.get('tag') ?? ''}`, region) : null;
	if (!isRegion(region) || !riotId) return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 });

	try {
		const account = await getAccount(region, riotId.gameName, riotId.tagLine);
		const [overview, page] = await Promise.all([
			getOverview(region, account.puuid),
			// Sin partidas la tarjeta igual muestra el rango.
			getMatchPage(region, account.puuid).catch(() => null),
		]);
		const card: FavoriteCard = {
			gameName: account.gameName,
			tagLine: account.tagLine,
			// La tarjeta no usa las maestrias: no hace falta mandarlas.
			overview: { ...overview, masteries: [] },
			recent: recentResults(page?.matches ?? []),
		};
		return NextResponse.json(card);
	} catch (error) {
		const status = error instanceof RiotError ? error.status : 500;
		return NextResponse.json({ error: describeRiotError(error).detail }, { status: status === 404 ? 404 : status === 429 ? 429 : 502 });
	}
}
