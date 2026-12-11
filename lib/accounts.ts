import type { RegionId } from './regions';
import type { MatchSummary } from './riot/types';

export interface TrackedAccount {
	gameName: string;
	tagLine: string;
	region: RegionId;
}

/** Resultado de una partida reciente, lo minimo para dibujar la racha de una tarjeta. */
export interface RecentResult {
	id: string;
	win: boolean;
}

/** Ultimas diez partidas jugadas (sin remakes), de la mas nueva a la mas vieja. */
export const recentResults = (matches: MatchSummary[]): RecentResult[] =>
	matches
		.filter((m) => !m.remake)
		.slice(0, 10)
		.map((m) => ({ id: m.id, win: m.me.win }));

/** Cuentas propias que se muestran en el home y en la navegacion. La primera es la principal. */
export const MY_ACCOUNTS: readonly [TrackedAccount, ...TrackedAccount[]] = [
	{ gameName: 'Mirato', tagLine: 'LOGI', region: 'las' },
	{ gameName: 'Fane', tagLine: 'LOGI', region: 'br' },
];
