import type { MatchSummary, PlayerLine } from './riot/types';

/*
 * Analisis del jugador. Cada aspecto se puntua de 0 a 100 comparando al jugador con los
 * otros nueve de cada partida (percentil dentro del lobby), y despues se promedia.
 * 50 significa "como el jugador promedio de tus partidas". No usa baremos externos,
 * asi que se ajusta solo al nivel y al modo de juego. Es una metrica propia, no de Riot.
 */

export interface Aspect {
	id: string;
	label: string;
	/** 0 a 100; 50 es el promedio del lobby. */
	score: number;
	/** Valor real promedio, para darle contexto al puntaje. */
	detail: string;
	/** Consejo cuando el aspecto esta flojo. */
	tip: string;
	/** Reconocimiento cuando el aspecto esta fuerte. */
	praise: string;
}

export interface Pattern {
	label: string;
	value: string;
	note: string;
}

export interface Analysis {
	games: number;
	aspects: Aspect[];
	strengths: Aspect[];
	weaknesses: Aspect[];
	patterns: Pattern[];
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

/** Percentil de `own` entre los valores de los demas. Con `lowerIsBetter` se invierte. */
function percentile(own: number, others: number[], lowerIsBetter = false): number | null {
	if (others.length === 0) return null;
	let below = 0;
	let equal = 0;
	for (const value of others) {
		if (value === own) equal++;
		else if (lowerIsBetter ? value > own : value < own) below++;
	}
	return ((below + equal / 2) / others.length) * 100;
}

const kda = (p: PlayerLine) => (p.kills + p.assists) / Math.max(1, p.deaths);

interface Metric {
	id: string;
	label: string;
	value: (p: PlayerLine, match: MatchSummary) => number;
	lowerIsBetter?: boolean;
	/** Quienes entran en la comparacion (ej. el farmeo no compara contra soportes). */
	applies?: (p: PlayerLine, match: MatchSummary) => boolean;
	format: (average: number) => string;
	tip: string;
	praise: string;
}

const perMinute = (value: number, match: MatchSummary) => value / Math.max(1, match.duration / 60);

const METRICS: Metric[] = [
	{
		id: 'fight',
		label: 'Pelea',
		value: kda,
		format: (v) => `${v.toFixed(2)} KDA`,
		tip: 'Tu KDA queda por debajo del lobby. Elegí mejor las peleas: entrá cuando tu equipo esté cerca y no fuerces jugadas en desventaja.',
		praise: 'Salís bien parado de las peleas: tu KDA supera al de la mayoría del lobby.',
	},
	{
		id: 'teamplay',
		label: 'Juego en equipo',
		value: (p) => p.kp,
		format: (v) => `${Math.round(v * 100)}% de participación`,
		tip: 'Participás en pocas kills de tu equipo. Rotá antes a las peleas y a los objetivos en vez de quedarte en la línea.',
		praise: 'Estás presente en casi todas las jugadas de tu equipo.',
	},
	{
		id: 'damage',
		label: 'Daño',
		value: (p, m) => perMinute(p.damage, m),
		format: (v) => `${Math.round(v)} de daño por minuto`,
		tip: 'Tu daño a campeones es bajo para el lobby. Buscá más intercambios en línea y posicionate para pegar durante toda la pelea.',
		praise: 'Hacés más daño que la mayoría de los jugadores de tus partidas.',
	},
	{
		id: 'farm',
		label: 'Farmeo',
		value: (p, m) => perMinute(p.cs, m),
		applies: (p) => p.position !== 'UTILITY',
		format: (v) => `${v.toFixed(1)} CS por minuto`,
		tip: 'Estás dejando oro en los súbditos. Practicá el último golpe y aprovechá las oleadas laterales después de la fase de líneas.',
		praise: 'Farmeás mejor que la mayoría: no regalás oro de súbditos.',
	},
	{
		id: 'gold',
		label: 'Economía',
		value: (p, m) => perMinute(p.gold, m),
		format: (v) => `${Math.round(v)} de oro por minuto`,
		tip: 'Generás menos oro que el lobby. Combiná farmeo con torres y objetivos para no depender solo de las kills.',
		praise: 'Tu ingreso de oro está por encima del lobby.',
	},
	{
		id: 'vision',
		label: 'Visión',
		value: (p, m) => perMinute(p.vision, m),
		applies: (_, m) => m.players.some((p) => p.vision > 0),
		format: (v) => `${v.toFixed(2)} de visión por minuto`,
		tip: 'Tu puntaje de visión es bajo. Comprá wards de control en cada vuelta a base y usá el trinket apenas se recarga.',
		praise: 'Aportás más visión que la mayoría de los jugadores.',
	},
	{
		id: 'survival',
		label: 'Supervivencia',
		value: (p) => p.deaths,
		lowerIsBetter: true,
		format: (v) => `${v.toFixed(1)} muertes por partida`,
		tip: 'Morís más que el resto del lobby. Mirá el minimapa antes de avanzar y evitá las muertes en solitario sin visión.',
		praise: 'Morís menos que la mayoría: no regalás ventajas.',
	},
];

export function analyze(matches: MatchSummary[]): Analysis {
	const played = matches.filter((m) => !m.remake);
	const aspects: Aspect[] = [];

	for (const metric of METRICS) {
		const scores: number[] = [];
		const raw: number[] = [];
		for (const match of played) {
			const applies = metric.applies ?? (() => true);
			if (!applies(match.me, match)) continue;
			const others = match.players.filter((p) => p.puuid !== match.me.puuid && applies(p, match)).map((p) => metric.value(p, match));
			const own = metric.value(match.me, match);
			const score = percentile(own, others, metric.lowerIsBetter);
			if (score === null) continue;
			scores.push(score);
			raw.push(own);
		}
		// Con menos de tres partidas validas el aspecto no dice nada.
		if (scores.length < 3) continue;
		aspects.push({
			id: metric.id,
			label: metric.label,
			score: Math.round(mean(scores)),
			detail: metric.format(mean(raw)),
			tip: metric.tip,
			praise: metric.praise,
		});
	}

	// Consistencia: que tan parejo es el puesto del jugador de una partida a otra.
	if (played.length >= 5) {
		const places = played.map((m) => m.me.place);
		const average = mean(places);
		const deviation = Math.sqrt(mean(places.map((place) => (place - average) ** 2)));
		aspects.push({
			id: 'consistency',
			label: 'Consistencia',
			score: Math.round(Math.max(0, Math.min(100, 100 - (deviation / 3.6) * 100))),
			detail: `Puesto promedio ${average.toFixed(1)} de 10, nota media ${Math.round(mean(played.map((m) => m.me.score)))}`,
			tip: 'Tu rendimiento cambia mucho de una partida a otra. Reducir el pool de campeones suele dar resultados más parejos.',
			praise: 'Rendís parecido partida tras partida, sin altibajos grandes.',
		});
	}

	const ranked = [...aspects].sort((a, b) => b.score - a.score);
	const strengths = ranked.filter((a) => a.score >= 55).slice(0, 3);
	const weaknesses = ranked
		.filter((a) => a.score < 50)
		.reverse()
		.slice(0, 3);

	return { games: played.length, aspects, strengths, weaknesses, patterns: findPatterns(played) };
}

const rate = (matches: MatchSummary[]) => `${Math.round((matches.filter((m) => m.me.win).length / Math.max(1, matches.length)) * 100)}%`;

/** Patrones simples de la muestra, al estilo de los "personal patterns" de League of Graphs. */
function findPatterns(played: MatchSummary[]): Pattern[] {
	const patterns: Pattern[] = [];
	const short = played.filter((m) => m.duration < 25 * 60);
	const long = played.filter((m) => m.duration >= 32 * 60);
	if (short.length >= 3) patterns.push({ label: 'Partidas cortas', value: rate(short), note: `${short.length} partidas de menos de 25 minutos` });
	if (long.length >= 3) patterns.push({ label: 'Partidas largas', value: rate(long), note: `${long.length} partidas de más de 32 minutos` });

	const wins = played.filter((m) => m.me.win);
	const losses = played.filter((m) => !m.me.win);
	if (wins.length >= 2 && losses.length >= 2) {
		patterns.push({
			label: 'Muertes al perder',
			value: mean(losses.map((m) => m.me.deaths)).toFixed(1),
			note: `Contra ${mean(wins.map((m) => m.me.deaths)).toFixed(1)} cuando ganás`,
		});
	}

	// Rendimiento despues de una derrota (las partidas vienen de la mas nueva a la mas vieja).
	const afterLoss = played.filter((_, i) => played[i + 1] && !played[i + 1]?.me.win);
	if (afterLoss.length >= 3) patterns.push({ label: 'Después de perder', value: rate(afterLoss), note: `Winrate en las ${afterLoss.length} partidas siguientes a una derrota` });

	const byPosition = new Map<string, MatchSummary[]>();
	for (const m of played) if (m.me.position) byPosition.set(m.me.position, [...(byPosition.get(m.me.position) ?? []), m]);
	const best = [...byPosition.entries()].filter(([, list]) => list.length >= 3).sort((a, b) => b[1].length - a[1].length)[0];
	if (best) {
		const names: Record<string, string> = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Soporte' };
		patterns.push({ label: `Rol principal: ${names[best[0]] ?? best[0]}`, value: rate(best[1]), note: `${best[1].length} partidas en esa posición` });
	}
	return patterns;
}
