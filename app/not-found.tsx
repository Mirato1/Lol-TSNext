import { SearchForm } from '@/components/search-form';

export default function NotFound() {
	return (
		<main className='mx-auto flex min-h-[calc(100dvh-10rem)] max-w-3xl flex-col justify-center px-4 py-16 sm:px-6'>
			<h1 className='text-4xl font-semibold tracking-tighter sm:text-5xl'>Esa página no existe</h1>
			<p className='mt-3 mb-8 max-w-[52ch] text-muted'>
				El link está mal escrito o el servidor no es válido. Buscá al jugador por su Riot ID.
			</p>
			<SearchForm variant='hero' />
		</main>
	);
}
