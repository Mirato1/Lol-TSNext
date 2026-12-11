import { ScalesIcon } from '@phosphor-icons/react/dist/ssr';
import Form from 'next/form';
import { REGIONS, REGION_IDS, type RegionId } from '@/lib/regions';

export interface CompareSide {
	region: RegionId;
	riotId: string;
}

function PlayerField({ side, label, value, invalid }: { side: 'a' | 'b'; label: string; value: CompareSide; invalid: boolean }) {
	const id = `comparar-${side}`;
	return (
		<div className='min-w-0 flex-1'>
			<label htmlFor={id} className='kicker mb-2 block'>
				{label}
			</label>
			<div
				className={`flex h-12 items-stretch rounded-lg border bg-panel-solid/80 p-1.5 backdrop-blur-md transition-[border-color,box-shadow] focus-within:border-accent-hi/70 focus-within:shadow-[0_0_0_4px_rgb(207_47_42/0.18)] ${
					invalid ? 'border-loss' : 'border-line-strong'
				}`}
			>
				<select
					name={`r${side}`}
					aria-label={`Servidor del ${label.toLowerCase()}`}
					defaultValue={value.region}
					className='cursor-pointer rounded-md bg-transparent px-1.5 text-sm font-semibold text-fg outline-none hover:bg-panel-2'
				>
					{REGION_IDS.map((region) => (
						<option key={region} value={region} className='bg-panel-solid text-fg'>
							{REGIONS[region].label}
						</option>
					))}
				</select>
				<span aria-hidden className='mx-1 my-1.5 w-px bg-line-strong' />
				<input
					id={id}
					name={side}
					type='text'
					required
					autoComplete='off'
					spellCheck={false}
					placeholder='Nombre#TAG'
					defaultValue={value.riotId}
					aria-invalid={invalid ? true : undefined}
					className='min-w-0 flex-1 bg-transparent px-2 text-base text-fg outline-none placeholder:text-muted'
				/>
			</div>
		</div>
	);
}

interface CompareFormProps {
	a: CompareSide;
	b: CompareSide;
	/** Lados cuyo Riot ID no se pudo interpretar. */
	invalid: { a: boolean; b: boolean };
}

/** Formulario del comparador. Navega a /comparar con los dos jugadores en la URL, asi el resultado se puede compartir. */
export function CompareForm({ a, b, invalid }: CompareFormProps) {
	return (
		// La key remonta los campos cuando cambia la URL (por ejemplo al tocar un atajo).
		<Form action='/comparar' key={`${a.region}:${a.riotId}:${b.region}:${b.riotId}`}>
			<div className='flex flex-col gap-3 sm:flex-row sm:items-end'>
				<PlayerField side='a' label='Jugador 1' value={a} invalid={invalid.a} />
				<span aria-hidden className='display hidden pb-3.5 text-lg font-black text-muted sm:block'>
					VS
				</span>
				<PlayerField side='b' label='Jugador 2' value={b} invalid={invalid.b} />
				<button type='submit' className='btn h-12 shrink-0 px-5 text-sm'>
					<ScalesIcon size={16} weight='bold' />
					Comparar
				</button>
			</div>
			{(invalid.a || invalid.b) && (
				<p role='alert' className='mt-2 text-sm font-medium text-accent-hi'>
					Escribí un Riot ID válido en cada lado, por ejemplo Mirato#LOGI.
				</p>
			)}
		</Form>
	);
}
