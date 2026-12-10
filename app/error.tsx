'use client';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
	return (
		<main className='mx-auto flex min-h-[calc(100dvh-10rem)] max-w-3xl flex-col justify-center px-4 py-16 sm:px-6'>
			<h1 className='text-4xl font-semibold tracking-tighter sm:text-5xl'>Algo se rompió</h1>
			<p className='mt-3 mb-8 max-w-[52ch] text-muted'>No pudimos mostrar esta página. Probá de nuevo.</p>
			<button
				type='button'
				onClick={reset}
				className='h-11 self-start rounded-lg bg-accent px-5 text-sm font-semibold text-accent-fg transition-transform active:scale-[0.97]'
			>
				Reintentar
			</button>
		</main>
	);
}
