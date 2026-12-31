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

function getClientRoleHomePath(role: string): string {
	switch (role) {
		case 'ADMIN':
			return '/admin'
		case 'OPD':
			return '/petugas'
		case 'PELAPOR':
			return '/profil'
		default:
			return '/'
	}
}

export function AuthRouteGuard({
	allowedRoles,
	children
}: AuthRouteGuardProps) {
	const pathname = usePathname()
	const router = useRouter()
	const [redirectTarget, setRedirectTarget] = useState<string | null>(null)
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
					setRedirectTarget('/login')
				}
				return
			}

			const user = res.data?.user as { role?: string | null } | undefined
			const role = user?.role ?? ''

			if (!user) {
				setRedirectTarget('/login')
				return
			}

			if (!permittedRoles.includes(role)) {
				setRedirectTarget(getClientRoleHomePath(role))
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
		if (!redirectTarget) return

		router.replace(redirectTarget)
		const fallbackTimer = window.setTimeout(() => {
			window.location.replace(redirectTarget)
		}, 1200)

		return () => window.clearTimeout(fallbackTimer)
	}, [redirectTarget, router])

	if (redirectTarget) {
		const isLoginRedirect = redirectTarget === '/login'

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
						{isLoginRedirect
							? 'Sesi Anda tidak valid atau telah berakhir. Mengalihkan ke halaman masuk...'
							: 'Anda tidak memiliki izin untuk mengakses halaman ini. Mengalihkan ke halaman utama Anda...'}
					</p>
					<Link
						href={redirectTarget}
						className={buttonVariants({ size: 'lg', className: 'mt-6 w-full' })}
					>
						{isLoginRedirect ? 'Masuk ke Akun' : 'Ke Halaman Utama'}
					</Link>
				</div>
			</div>
		)
	}

	return <>{children}</>
}
