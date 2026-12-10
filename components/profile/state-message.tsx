/** Estado vacio o de error dentro de una seccion. */
export function StateMessage({ title, detail, children }: { title: string; detail: string; children?: React.ReactNode }) {
	return (
		<div className='panel px-6 py-14 text-center'>
			<p className='display text-3xl font-black sm:text-4xl'>{title}</p>
			<p className='mx-auto mt-3 max-w-[46ch] text-sm text-muted'>{detail}</p>
			{children && <div className='mt-7 flex justify-center'>{children}</div>}
		</div>
	);
}
