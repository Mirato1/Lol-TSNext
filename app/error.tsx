'use client';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
	return (
		<main className='mx-auto flex min-h-[calc(100dvh-14rem)] max-w-3xl flex-col justify-center px-4 py-16 sm:px-6'>
			<h1 className='display text-5xl font-black sm:text-7xl'>
				Algo se <span className='text-accent-hi'>rompió</span>
			</h1>
			<p className='mt-5 mb-8 max-w-[52ch] text-muted'>No pudimos mostrar esta página. Probá de nuevo.</p>
			<button type='button' onClick={reset} className='btn h-11 self-start px-6 text-xs'>
				Reintentar
			</button>
		</main>
	);
}
