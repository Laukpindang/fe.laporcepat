'use client'

import { ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { buttonVariants } from '@/components/ui/button'
import type { Role } from '@/generated/prisma/enums'
import { authClient } from '@/lib/auth-client'

interface AuthRouteGuardProps {
	allowedRoles: readonly Role[]
	children: ReactNode
}

export function AuthRouteGuard({
	allowedRoles,
	children
}: AuthRouteGuardProps) {
	const pathname = usePathname()
	const router = useRouter()
	const [unauthorized, setUnauthorized] = useState(false)
	const allowedRolesKey = allowedRoles.join(',')

	const verifySession = useCallback(async () => {
		const permittedRoles = allowedRolesKey ? allowedRolesKey.split(',') : []

		try {
			const res = await authClient.getSession({
				fetchOptions: { cache: 'no-store' }
			})

			if (res.error) {
				const status = (res.error as { status?: number }).status
				if (status === 401 || status === 403) {
					setUnauthorized(true)
				}
				return
			}

			const user = res.data?.user as { role?: string | null } | undefined
			const role = user?.role ?? ''

			if (!user || !permittedRoles.includes(role)) {
				setUnauthorized(true)
			}
		} catch {
			// Abaikan gangguan jaringan sementara agar tidak memutus sesi sah
		}
	}, [allowedRolesKey])

	useEffect(() => {
		if (!pathname) return
		void verifySession()
	}, [pathname, verifySession])

	useEffect(() => {
		const handleFocus = () => {
			void verifySession()
		}
		const handleVisibility = () => {
			if (document.visibilityState === 'visible') {
				void verifySession()
			}
		}
		const handlePageShow = (event: PageTransitionEvent) => {
			if (event.persisted) {
				void verifySession()
			}
		}

		window.addEventListener('focus', handleFocus)
		window.addEventListener('pageshow', handlePageShow)
		document.addEventListener('visibilitychange', handleVisibility)

		return () => {
			window.removeEventListener('focus', handleFocus)
			window.removeEventListener('pageshow', handlePageShow)
			document.removeEventListener('visibilitychange', handleVisibility)
		}
	}, [verifySession])

	useEffect(() => {
		if (!unauthorized) return

		router.replace('/login')
		const fallbackTimer = window.setTimeout(() => {
			window.location.replace('/login')
		}, 1200)

		return () => window.clearTimeout(fallbackTimer)
	}, [unauthorized, router])

	if (unauthorized) {
		return (
			<div
				role="alertdialog"
				aria-modal="true"
				aria-labelledby="unauthorized-cover-title"
				className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4 backdrop-blur-sm"
			>
				<div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-lg sm:p-8">
					<div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
						<ShieldAlert className="size-6" aria-hidden="true" />
					</div>
					<h1
						id="unauthorized-cover-title"
						className="mt-4 text-xl font-bold tracking-tight text-foreground"
					>
						Akses Tidak Diizinkan
					</h1>
					<p className="mt-2 text-sm leading-relaxed text-muted-foreground">
						Sesi Anda tidak valid atau Anda tidak memiliki izin untuk mengakses
						halaman ini. Mengalihkan ke halaman masuk...
					</p>
					<Link
						href="/login"
						className={buttonVariants({ size: 'lg', className: 'mt-6 w-full' })}
					>
						Masuk ke Akun
					</Link>
				</div>
			</div>
		)
	}

	return <>{children}</>
}
