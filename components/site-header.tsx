'use client';

import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MY_ACCOUNTS } from '@/lib/accounts';
import { isRegion, profileHref } from '@/lib/regions';
import { SearchForm } from './search-form';
import { ThemeToggle } from './theme-toggle';

export function SiteHeader() {
	const pathname = decodeURIComponent(usePathname()).toLowerCase();
	const isHome = pathname === '/';
	const segment = pathname.startsWith('/summoner/') ? (pathname.split('/')[2] ?? '') : '';
	const currentRegion = isRegion(segment) ? segment : undefined;

	return (
		<header className='fixed inset-x-0 top-0 z-40 h-16 border-b border-line bg-bg/85 backdrop-blur-md'>
			<div className='mx-auto flex h-full max-w-[1400px] items-center gap-3 px-4 sm:gap-6 sm:px-6'>
				<Link href='/' className='text-xl font-bold tracking-tight text-accent'>
					MIRATOP
				</Link>

				<nav aria-label='Mis cuentas' className='flex items-center gap-1'>
					{MY_ACCOUNTS.map((account) => {
						const href = profileHref(account.region, account.gameName, account.tagLine);
						const active = pathname === decodeURIComponent(href).toLowerCase();
						return (
							<Link
								key={href}
								href={href}
								aria-current={active ? 'page' : undefined}
								className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
									active ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg'
								}`}
							>
								{account.gameName}
							</Link>
						);
					})}
				</nav>

				<div className='ml-auto flex items-center gap-2'>
					{!isHome && (
						<>
							<div className='hidden md:block'>
								<SearchForm variant='compact' region={currentRegion} />
							</div>
							<Link
								href='/#buscar'
								aria-label='Buscar jugador'
								className='grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg md:hidden'
							>
								<MagnifyingGlassIcon size={18} weight='bold' />
							</Link>
						</>
					)}
					<ThemeToggle />
				</div>
			</div>
		</header>
	);
}
