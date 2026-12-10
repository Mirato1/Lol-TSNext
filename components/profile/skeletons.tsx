/* Esqueletos con la misma forma que el contenido final, para que no salte el layout. */

export function HistorySkeleton() {
	return (
		<div aria-hidden className='grid gap-2.5'>
			<div className='skeleton h-[4.25rem] rounded-xl' />
			{Array.from({ length: 6 }, (_, i) => (
				<div key={i} className='skeleton h-36 rounded-xl lg:h-[5.75rem]' />
			))}
		</div>
	);
}

export function ProfileSkeleton() {
	return (
		<div aria-busy='true' aria-label='Cargando perfil'>
			<div className='border-b border-line'>
				<div className='mx-auto flex max-w-[1400px] items-center gap-5 px-4 py-8 sm:px-6 sm:py-10'>
					<div className='skeleton size-20 rounded-xl sm:size-24' />
					<div className='grid gap-3'>
						<div className='skeleton h-8 w-56' />
						<div className='skeleton h-4 w-32' />
						<div className='skeleton h-9 w-32' />
					</div>
				</div>
			</div>
			<div className='mx-auto grid max-w-[1400px] gap-6 px-4 py-6 sm:px-6 xl:grid-cols-[300px_minmax(0,1fr)]'>
				<div className='grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1'>
					<div className='skeleton h-28 rounded-xl' />
					<div className='skeleton h-28 rounded-xl' />
					<div className='skeleton hidden h-28 rounded-xl lg:block xl:h-48' />
				</div>
				<HistorySkeleton />
			</div>
		</div>
	);
}
