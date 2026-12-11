import 'server-only';

export class RiotError extends Error {
	constructor(
		public readonly status: number,
		message: string,
	) {
		super(message);
		this.name = 'RiotError';
	}
}

interface RiotFetchOptions {
	/** Segundos de cache. `false` cachea para siempre (datos inmutables). */
	revalidate: number | false;
	tags?: string[];
	/** TFT usa su propia key (RIOT_TFT_API_KEY). Por defecto, la de LoL. */
	game?: 'lol' | 'tft';
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Unico punto de salida hacia la API de Riot. La key nunca sale del servidor. */
export async function riotFetch<T>(host: string, path: string, { revalidate, tags, game = 'lol' }: RiotFetchOptions): Promise<T> {
	const variable = game === 'tft' ? 'RIOT_TFT_API_KEY' : 'RIOT_API_KEY';
	const key = process.env[variable];
	if (!key) throw new RiotError(401, `Falta la variable ${variable}`);

	const init: RequestInit =
		revalidate === false
			? { headers: { 'X-Riot-Token': key }, cache: 'force-cache', next: { tags } }
			: { headers: { 'X-Riot-Token': key }, next: { revalidate, tags } };
	const url = `https://${host}.api.riotgames.com${path}`;

	let res = await fetch(url, init);
	if (res.status === 429) {
		// Un solo reintento, y solo si Riot pide esperar poco.
		const wait = Number(res.headers.get('retry-after') ?? '1');
		if (wait <= 3) {
			await sleep(wait * 1000);
			res = await fetch(url, init);
		}
	}
	if (!res.ok) throw new RiotError(res.status, `Riot respondio ${res.status} en ${path.split('?')[0]}`);
	return (await res.json()) as T;
}

/** Mensaje para mostrarle al usuario segun el error. */
export function describeRiotError(error: unknown): { title: string; detail: string } {
	const status = error instanceof RiotError ? error.status : 0;
	if (status === 404) {
		return { title: 'No encontramos ese jugador', detail: 'Revisá el Riot ID, el tag y el servidor elegido.' };
	}
	if (status === 429) {
		return { title: 'Demasiadas consultas', detail: 'Llegamos al límite de la API de Riot. Probá de nuevo en un minuto.' };
	}
	if (status === 401 || status === 403) {
		return { title: 'API key inválida', detail: 'La key de Riot falta o está vencida. Hay que renovarla en el servidor.' };
	}
	return { title: 'Riot no responde', detail: 'No pudimos traer los datos. Probá de nuevo en un rato.' };
}
