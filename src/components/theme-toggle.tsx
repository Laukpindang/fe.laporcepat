'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'

export function ThemeToggle() {
	const { resolvedTheme, systemTheme, setTheme } = useTheme()

	function handleToggle() {
		const current =
			resolvedTheme ??
			(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
		const next = current === 'dark' ? 'light' : 'dark'
		const system =
			systemTheme ??
			(window.matchMedia('(prefers-color-scheme: dark)').matches
				? 'dark'
				: 'light')

		setTheme(next === system ? 'system' : next)
	}

	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			onClick={handleToggle}
			title="Ubah tema"
		>
			<Moon className="dark:hidden" aria-hidden="true" />
			<Sun className="hidden dark:block" aria-hidden="true" />
			<span className="sr-only dark:hidden">Ubah ke mode gelap</span>
			<span className="sr-only hidden dark:inline">Ubah ke mode terang</span>
		</Button>
	)
}
