import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import './globals.css';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

export const metadata: Metadata = {
	title: { default: 'MiraTOP', template: '%s | MiraTOP' },
	description: 'Tracker personal de League of Legends: las cuentas de Mirato y búsqueda rápida de cualquier jugador.',
};

export const viewport: Viewport = {
	themeColor: [
		{ media: '(prefers-color-scheme: dark)', color: '#0a0d12' },
		{ media: '(prefers-color-scheme: light)', color: '#f4f4f5' },
	],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang='es' suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`}>
			<body className='flex min-h-dvh flex-col'>
				<ThemeProvider attribute='class' defaultTheme='system' enableSystem disableTransitionOnChange>
					<SiteHeader />
					<div className='flex-1 pt-16'>{children}</div>
					<SiteFooter />
				</ThemeProvider>
			</body>
		</html>
	);
}
