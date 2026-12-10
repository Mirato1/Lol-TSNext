const QUEUE_NAMES: Record<number, string> = {
	400: 'Normal',
	420: 'Solo/Duo',
	430: 'Normal',
	440: 'Flex',
	450: 'ARAM',
	480: 'Swiftplay',
	490: 'Partida rápida',
	700: 'Clash',
	900: 'URF',
	1300: 'Nexus Blitz',
	1700: 'Arena',
	1900: 'URF',
};

const MODE_NAMES: Record<string, string> = {
	CLASSIC: 'Normal',
	ARAM: 'ARAM',
	CHERRY: 'Arena',
	URF: 'URF',
};

export function queueName(queueId: number, gameMode: string): string {
	return QUEUE_NAMES[queueId] ?? MODE_NAMES[gameMode] ?? 'Otro modo';
}

export const QUEUE_FILTERS = [
	{ id: 'all', label: 'Todas', queue: undefined },
	{ id: 'solo', label: 'Solo/Duo', queue: 420 },
	{ id: 'flex', label: 'Flex', queue: 440 },
	{ id: 'aram', label: 'ARAM', queue: 450 },
] as const;

export type QueueFilterId = (typeof QUEUE_FILTERS)[number]['id'];

export function resolveQueueFilter(value: string | undefined) {
	return QUEUE_FILTERS.find((filter) => filter.id === value) ?? QUEUE_FILTERS[0];
}
