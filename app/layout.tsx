import type { Metadata, Viewport } from 'next';
import { Saira } from 'next/font/google';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import './globals.css';

const sans = Saira({ subsets: ['latin'], variable: '--font-saira', axes: ['wdth'] });

export const metadata: Metadata = {
	title: { default: 'MiraTOP', template: '%s | MiraTOP' },
	description: 'Tracker personal de League of Legends: las cuentas de Mirato y búsqueda rápida de cualquier jugador.',
};

export const viewport: Viewport = { themeColor: '#09080a' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang='es' className={sans.variable}>
			<body className='flex min-h-dvh flex-col'>
				<SiteHeader />
				<div className='flex-1 pt-14'>{children}</div>
				<SiteFooter />
			</body>
		</html>
	);
}
