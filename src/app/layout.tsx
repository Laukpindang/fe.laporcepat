import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

import Footer from '@/components/footer'
import Header from '@/components/header'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/toast'

const inter = Inter({
	variable: '--font-inter',
	subsets: ['latin'],
	display: 'swap'
})

export const metadata: Metadata = {
	title: 'LaporCepat — Pemerintah Kabupaten Bandung',
	description:
		'Platform pelaporan, pemantauan, dan verifikasi keluhan fasilitas umum di Kabupaten Bandung'
}

export const viewport: Viewport = {
	width: 'device-width',
	initialScale: 1,
	viewportFit: 'cover',
	colorScheme: 'light dark'
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
	return (
		<html
			lang="id"
			className={`${inter.variable} ${inter.className} h-full antialiased`}
			suppressHydrationWarning
		>
			<body className="min-h-dvh flex flex-col bg-background text-foreground">
				<ThemeProvider
					attribute="class"
					defaultTheme="system"
					enableSystem
					disableTransitionOnChange
				>
					<Header />
					<main className="flex-1 flex flex-col">{children}</main>
					<Footer />
					<Toaster limit={5} />
				</ThemeProvider>
			</body>
		</html>
	)
}
