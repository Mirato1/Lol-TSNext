import { Ambient } from '@/components/ambient';
import { SearchForm } from '@/components/search-form';

export default function NotFound() {
	return (
		<main className='mx-auto flex min-h-[calc(100dvh-14rem)] max-w-3xl flex-col justify-center px-4 py-16 sm:px-6'>
			<Ambient champion='Aatrox' />
			<h1 className='display text-5xl font-black sm:text-7xl'>
				Esa página <span className='text-accent-hi'>no existe</span>
			</h1>
			<p className='mt-5 mb-8 max-w-[52ch] text-muted'>
				El link está mal escrito o el servidor no es válido. Buscá al jugador por su Riot ID.
			</p>
			<SearchForm variant='hero' />
		</main>
	);
}
