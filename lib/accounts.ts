import type { RegionId } from './regions';

export interface TrackedAccount {
	gameName: string;
	tagLine: string;
	region: RegionId;
}

/** Cuentas propias que se muestran en el home y en la navegacion. La primera es la principal. */
export const MY_ACCOUNTS: readonly [TrackedAccount, ...TrackedAccount[]] = [
	{ gameName: 'Mirato', tagLine: 'LOGI', region: 'las' },
	{ gameName: 'Fane', tagLine: 'LOGI', region: 'br' },
];
