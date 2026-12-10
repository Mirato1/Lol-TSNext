'use client';

import { MoonIcon, SunIcon } from '@phosphor-icons/react';
import { useTheme } from 'next-themes';

export function ThemeToggle() {
	const { resolvedTheme, setTheme } = useTheme();

	return (
		<button
			type='button'
			aria-label='Cambiar tema'
			onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
			className='grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95'
		>
			<SunIcon size={18} weight='bold' className='hidden dark:block' />
			<MoonIcon size={18} weight='bold' className='dark:hidden' />
		</button>
	);
}
