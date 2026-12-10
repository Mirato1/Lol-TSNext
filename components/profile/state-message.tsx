/** Estado vacio o de error dentro de una seccion. */
export function StateMessage({ title, detail, children }: { title: string; detail: string; children?: React.ReactNode }) {
	return (
		<div className='rounded-xl border border-dashed border-line px-6 py-12 text-center'>
			<p className='text-lg font-semibold'>{title}</p>
			<p className='mx-auto mt-1 max-w-[46ch] text-sm text-muted'>{detail}</p>
			{children && <div className='mt-6 flex justify-center'>{children}</div>}
		</div>
	);
}
