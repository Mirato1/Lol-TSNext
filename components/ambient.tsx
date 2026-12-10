import Image from 'next/image';
import { championSplash } from '@/lib/assets';

/**
 * Fondo ambiental: el arte del campeon, muy desenfocado, fijo detras de la pagina.
 * Asi el color de cada pantalla sale del campeon que se esta mirando y no de un gradiente generico.
 */
export function Ambient({ champion }: { champion: string }) {
	return (
		<div aria-hidden className='pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg'>
			<Image
				src={championSplash(champion)}
				alt=''
				fill
				sizes='320px'
				quality={40}
				className='scale-125 object-cover opacity-45 blur-3xl saturate-150'
			/>
			<div className='absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,transparent_0%,var(--bg)_78%)]' />
		</div>
	);
}
