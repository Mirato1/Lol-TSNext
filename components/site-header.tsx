'use client';

import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MY_ACCOUNTS } from '@/lib/accounts';
import { REGIONS, isRegion, profileHref } from '@/lib/regions';
import { SearchForm } from './search-form';

export function SiteHeader() {
	const pathname = decodeURIComponent(usePathname()).toLowerCase();
	const isHome = pathname === '/';
	const segment = pathname.startsWith('/summoner/') ? (pathname.split('/')[2] ?? '') : '';
	const currentRegion = isRegion(segment) ? segment : undefined;

	return (
		<header className='fixed inset-x-0 top-0 z-40 h-14 border-b border-line bg-bg/75 backdrop-blur-xl'>
			<div className='mx-auto flex h-full max-w-[1400px] items-stretch gap-4 px-4 sm:gap-8 sm:px-6'>
				<Link href='/' aria-label='MiraTOP, inicio' className='display flex items-center text-2xl font-black'>
					Mira<span className='text-accent-hi'>Top</span>
				</Link>

				<nav aria-label='Mis cuentas' className='flex items-stretch'>
					{MY_ACCOUNTS.map((account) => {
						const href = profileHref(account.region, account.gameName, account.tagLine);
						const active = pathname === decodeURIComponent(href).toLowerCase();
						return (
							<Link
								key={href}
								href={href}
								aria-current={active ? 'page' : undefined}
								className={`group relative flex items-center gap-1.5 px-3 text-sm font-semibold transition-colors ${
									active ? 'text-fg' : 'text-muted hover:text-fg'
								}`}
							>
								{account.gameName}
								<span className='hidden text-[10px] font-medium tracking-wider text-muted sm:inline'>
									{REGIONS[account.region].label}
								</span>
								<span
									aria-hidden
									className={`absolute inset-x-3 -bottom-px h-px origin-left bg-accent-hi shadow-[0_0_10px_1px_var(--accent)] transition-transform duration-300 ease-out-expo ${
										active ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
									}`}
								/>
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
								className='grid size-9 place-items-center rounded-md text-muted transition-colors hover:bg-panel-2 hover:text-fg md:hidden'
							>
								<MagnifyingGlassIcon size={18} weight='bold' />
							</Link>
						</>
					)}
				</div>
			</div>
		</header>
	);
}
