'use client';

import { MagnifyingGlassIcon, ScalesIcon, TrophyIcon } from '@phosphor-icons/react';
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
			<div className='mx-auto flex h-full max-w-[1400px] items-stretch gap-2.5 px-4 sm:gap-8 sm:px-6'>
				<Link href='/' aria-label='MiraTOP, inicio' className='display flex shrink-0 items-center text-xl font-black sm:text-2xl'>
					Mira<span className='text-accent-hi'>Top</span>
				</Link>

				{/* Si no entra todo (telefonos angostos) esta parte se desliza en vez de desbordar la pagina. */}
				<nav aria-label='Mis cuentas' className='flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] sm:gap-1 [&::-webkit-scrollbar]:hidden'>
					{MY_ACCOUNTS.map((account) => {
						const href = profileHref(account.region, account.gameName, account.tagLine);
						const active = pathname === decodeURIComponent(href).toLowerCase();
						return (
							<Link
								key={href}
								href={href}
								aria-current={active ? 'page' : undefined}
								className={`flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-semibold transition-colors sm:px-3 ${
									active ? 'bg-fg/10 text-fg' : 'text-muted hover:bg-fg/5 hover:text-fg'
								}`}
							>
								{account.gameName}
								<span className='hidden text-[10px] font-medium tracking-wider text-muted sm:inline'>
									{REGIONS[account.region].label}
								</span>
							</Link>
						);
					})}
				</nav>

				<div className='ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2'>
					<Link
						href='/ranking'
						aria-label='Ranking de seguidos'
						aria-current={pathname === '/ranking' ? 'page' : undefined}
						className={`flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors sm:px-3 ${
							pathname === '/ranking' ? 'bg-fg/10 text-fg' : 'text-muted hover:bg-fg/5 hover:text-fg'
						}`}
					>
						<TrophyIcon size={18} weight='bold' />
						<span className='hidden lg:inline'>Ranking</span>
					</Link>
					<Link
						href='/comparar'
						aria-label='Comparar jugadores'
						aria-current={pathname === '/comparar' ? 'page' : undefined}
						className={`flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors sm:px-3 ${
							pathname === '/comparar' ? 'bg-fg/10 text-fg' : 'text-muted hover:bg-fg/5 hover:text-fg'
						}`}
					>
						<ScalesIcon size={18} weight='bold' />
						<span className='hidden lg:inline'>Comparar</span>
					</Link>
					{!isHome && (
						<>
							<div className='hidden md:block'>
								<SearchForm variant='compact' region={currentRegion} />
							</div>
							<Link
								href='/#buscar'
								aria-label='Buscar jugador'
								className='grid h-9 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-panel-2 hover:text-fg sm:w-9 md:hidden'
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
