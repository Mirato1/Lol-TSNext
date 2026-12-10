/* Esqueletos con la misma forma que el contenido final, para que no salte el layout. */

export function HistorySkeleton() {
	return (
		<div aria-hidden className='grid gap-2'>
			<div className='skeleton h-40 lg:h-28' />
			{Array.from({ length: 6 }, (_, i) => (
				<div key={i} className='skeleton h-36 lg:h-[5.5rem]' />
			))}
		</div>
	);
}

export function ProfileSkeleton() {
	return (
		<div aria-busy='true' aria-label='Cargando perfil'>
			<div className='mx-auto flex max-w-[1400px] items-center gap-5 px-4 py-10 sm:px-6 sm:py-12'>
				<div className='skeleton size-20 sm:size-24' />
				<div className='grid gap-3'>
					<div className='skeleton h-12 w-64 sm:h-16 sm:w-96' />
					<div className='skeleton h-4 w-40' />
					<div className='skeleton h-9 w-32' />
				</div>
			</div>
			<div className='mx-auto grid max-w-[1400px] grid-cols-1 gap-5 px-4 pb-6 sm:px-6 xl:grid-cols-[320px_minmax(0,1fr)]'>
				<div className='grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-1'>
					<div className='skeleton h-32' />
					<div className='skeleton h-32' />
					<div className='skeleton hidden h-64 xl:block' />
				</div>
				<HistorySkeleton />
			</div>
		</div>
	);
}
