'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { GovBrandLockup } from './gov-emblem'
import { ThemeToggle } from './theme-toggle'

function HeaderFallback() {
	return (
		<div className="w-full">
			<div className="h-10 bg-gov-navy" />
			<div className="h-20 border-b border-border bg-card" />
		</div>
	)
}

type AuthRole = 'masyarakat' | 'petugas' | 'admin'

function HeaderInner() {
	const pathname = usePathname() || '/'
	const searchParams = useSearchParams()
	const router = useRouter()
	const [logged, setLogged] = useState(false)
	const [role, setRole] = useState<AuthRole | null>(null)

	useEffect(() => {
		const syncAuth = () => {
			const isLogged =
				Boolean(pathname) &&
				localStorage.getItem('laporcepat-logged') === 'logged'
			const storedRole = localStorage.getItem('laporcepat-role')
			const nextRole: AuthRole | null =
				storedRole === 'admin' ||
				storedRole === 'petugas' ||
				storedRole === 'masyarakat'
					? storedRole
					: isLogged
						? 'masyarakat'
						: null
			setLogged(isLogged)
			setRole(isLogged ? nextRole : null)
		}

		syncAuth()
		window.addEventListener('storage', syncAuth)
		window.addEventListener('laporcepat-auth', syncAuth)
		return () => {
			window.removeEventListener('storage', syncAuth)
			window.removeEventListener('laporcepat-auth', syncAuth)
		}
	}, [pathname])

	const handleLogout = () => {
		localStorage.removeItem('laporcepat-logged')
		localStorage.removeItem('laporcepat-role')
		setLogged(false)
		setRole(null)
		window.dispatchEvent(new Event('laporcepat-auth'))
		router.push('/login')
	}

	const isAuthRoute = pathname === '/login' || pathname === '/register'
	const isPetugasRoute = pathname.startsWith('/petugas')
	const isAdminRoute = pathname.startsWith('/admin')

	const isPetugasSession = logged && role === 'petugas'
	const isAdminSession = logged && role === 'admin'
	const isCitizenSession = logged && !isPetugasSession && !isAdminSession
	const showPetugasChrome = isPetugasSession && isPetugasRoute
	const showAdminChrome = isAdminSession && isAdminRoute

	const tab = searchParams.get('tab')

	const utilityLeftText = showPetugasChrome
		? 'Portal Kerja Petugas Verifikator · Pemerintah Kabupaten Bandung · Diskominfo'
		: showAdminChrome
			? 'Portal Administrator Sistem · Pemerintah Kabupaten Bandung · Diskominfo'
			: 'PORTAL RESMI PEMERINTAH KABUPATEN BANDUNG · LAYANAN PENGADUAN FASILITAS UMUM'

	const brandHref = showPetugasChrome
		? '/petugas'
		: showAdminChrome
			? '/admin'
			: '/'

	const brandSubtitle = showPetugasChrome
		? 'VERIFIKATOR KABUPATEN BANDUNG'
		: showAdminChrome
			? 'ADMIN KABUPATEN BANDUNG'
			: 'PEMERINTAH KABUPATEN BANDUNG'

	const navLinkClass = (active: boolean) =>
		active
			? 'border-b-2 border-primary pb-1 text-primary font-semibold'
			: 'pb-1 text-muted-foreground transition-colors hover:text-foreground'

	return (
		<>
			<div className="w-full bg-gov-navy text-[11px] text-slate-200">
				<div className="mx-auto flex h-10 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-20">
					<div className="flex min-w-0 items-center gap-2">
						<span
							aria-hidden="true"
							className="size-1.5 shrink-0 rounded-full bg-blue-400"
						/>
						<span className="truncate font-medium tracking-[0.03em]">
							{utilityLeftText}
						</span>
					</div>
					<div className="flex shrink-0 items-center gap-3">
						{showPetugasChrome ? (
							<span className="hidden text-slate-300 md:inline">
								Batas SLA Verifikasi Awal: Maks. 3 Hari Kerja
							</span>
						) : showAdminChrome ? (
							<span className="hidden text-slate-300 md:inline">
								Status Sistem: Operasional · 99,98% Uptime
							</span>
						) : (
							<a
								href="tel:112"
								className="rounded-full border border-white/15 bg-gov-navy-muted px-2.5 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e4075]"
							>
								Darurat 112
							</a>
						)}
					</div>
				</div>
			</div>

			{!isAuthRoute && (
				<header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
					<div className="mx-auto flex min-h-20 max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-8 lg:px-20">
						<Link
							href={brandHref}
							className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
						>
							<GovBrandLockup subtitle={brandSubtitle} />
						</Link>

						<nav
							aria-label="Navigasi utama"
							className="flex flex-wrap items-center gap-4 text-sm font-medium sm:gap-6"
						>
							{showPetugasChrome ? (
								<>
									<Link
										href="/petugas?tab=verifikasi"
										aria-current={
											pathname.startsWith('/petugas/verifikasi') ||
											(pathname === '/petugas' &&
												(!tab || tab === 'verifikasi'))
												? 'page'
												: undefined
										}
										className={navLinkClass(
											pathname.startsWith('/petugas/verifikasi') ||
												(pathname === '/petugas' &&
													(!tab || tab === 'verifikasi'))
										)}
									>
										Verifikasi
									</Link>
									<Link
										href="/petugas?tab=sla"
										aria-current={tab === 'sla' ? 'page' : undefined}
										className={navLinkClass(tab === 'sla')}
									>
										Monitoring SLA
									</Link>
									<Link
										href="/petugas?tab=log"
										aria-current={tab === 'log' ? 'page' : undefined}
										className={navLinkClass(tab === 'log')}
									>
										Log Pengaduan
									</Link>
								</>
							) : showAdminChrome ? (
								<>
									<Link
										href="/admin?tab=dashboard"
										aria-current={
											!tab || tab === 'dashboard' ? 'page' : undefined
										}
										className={navLinkClass(!tab || tab === 'dashboard')}
									>
										Dashboard
									</Link>
									<Link
										href="/admin?tab=pengguna"
										aria-current={tab === 'pengguna' ? 'page' : undefined}
										className={navLinkClass(tab === 'pengguna')}
									>
										Manajemen Pengguna
									</Link>
								</>
							) : isPetugasSession ? (
								<>
									<Link
										href="/"
										aria-current={pathname === '/' ? 'page' : undefined}
										className={navLinkClass(pathname === '/')}
									>
										Beranda
									</Link>
									<Link
										href="/petugas"
										aria-current={isPetugasRoute ? 'page' : undefined}
										className={navLinkClass(isPetugasRoute)}
									>
										Portal Petugas
									</Link>
									<Link href="/#lacak" className={navLinkClass(false)}>
										Lacak Pengaduan
									</Link>
								</>
							) : isAdminSession ? (
								<>
									<Link
										href="/"
										aria-current={pathname === '/' ? 'page' : undefined}
										className={navLinkClass(pathname === '/')}
									>
										Beranda
									</Link>
									<Link
										href="/admin"
										aria-current={isAdminRoute ? 'page' : undefined}
										className={navLinkClass(isAdminRoute)}
									>
										Portal Admin
									</Link>
									<Link href="/#lacak" className={navLinkClass(false)}>
										Lacak Pengaduan
									</Link>
								</>
							) : isCitizenSession ? (
								<>
									<Link
										href="/"
										aria-current={pathname === '/' ? 'page' : undefined}
										className={navLinkClass(pathname === '/')}
									>
										Beranda
									</Link>
									<Link
										href="/pengaduan"
										aria-current={
											pathname === '/pengaduan' ||
											(pathname.startsWith('/pengaduan/') &&
												pathname !== '/pengaduan/baru')
												? 'page'
												: undefined
										}
										className={navLinkClass(
											pathname === '/pengaduan' ||
												(pathname.startsWith('/pengaduan/') &&
													pathname !== '/pengaduan/baru')
										)}
									>
										Pengaduan Saya
									</Link>
									<Link
										href="/pengaduan/baru"
										aria-current={
											pathname === '/pengaduan/baru' ? 'page' : undefined
										}
										className={navLinkClass(pathname === '/pengaduan/baru')}
									>
										Buat Pengaduan
									</Link>
									<Link href="/#lacak" className={navLinkClass(false)}>
										Lacak Tiket
									</Link>
								</>
							) : (
								<>
									<Link
										href="/"
										aria-current={pathname === '/' ? 'page' : undefined}
										className={navLinkClass(pathname === '/')}
									>
										Beranda
									</Link>
									<Link href="/#alur" className={navLinkClass(false)}>
										Alur Pengaduan
									</Link>
									<Link href="/#lacak" className={navLinkClass(false)}>
										Lacak Pengaduan
									</Link>
									<Link href="/#kategori" className={navLinkClass(false)}>
										Transparansi SLA
									</Link>
									<Link
										href="/#informasi-publik"
										className={navLinkClass(false)}
									>
										PPID &amp; Regulasi
									</Link>
								</>
							)}
						</nav>

						<div className="flex items-center gap-2.5">
							{isPetugasSession ? (
								<>
									<Link
										href="/petugas"
										className="hidden items-center gap-2 rounded-full border border-border bg-secondary/60 py-1 pr-3 pl-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary sm:inline-flex"
									>
										<span className="flex size-7 items-center justify-center rounded-full bg-gov-navy text-[11px] font-bold text-white">
											PV
										</span>
										<span>Budi Santoso · Verifikator</span>
									</Link>
									<Button
										variant="outline"
										size="sm"
										type="button"
										onClick={handleLogout}
									>
										Keluar
									</Button>
								</>
							) : isAdminSession ? (
								<>
									<Link
										href="/admin"
										className="hidden items-center gap-2 rounded-full border border-border bg-secondary/60 py-1 pr-3 pl-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary sm:inline-flex"
									>
										<span className="flex size-7 items-center justify-center rounded-full bg-gov-navy text-[11px] font-bold text-white">
											AD
										</span>
										<span>Hendra Gunawan · Admin</span>
									</Link>
									<Button
										variant="outline"
										size="sm"
										type="button"
										onClick={handleLogout}
									>
										Keluar
									</Button>
								</>
							) : isCitizenSession ? (
								<>
									<Link
										href="/profil"
										className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/60 py-1 pr-3 pl-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
									>
										<span className="flex size-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
											TS
										</span>
										<span className="hidden sm:inline">Tatang S.</span>
									</Link>
									<Button
										variant="outline"
										size="sm"
										type="button"
										onClick={handleLogout}
									>
										Keluar
									</Button>
								</>
							) : (
								<>
									<Link
										href="/login"
										className={buttonVariants({ variant: 'outline', size: 'sm' })}
									>
										Masuk
									</Link>
									<Link
										href="/register"
										className={buttonVariants({ variant: 'default', size: 'sm' })}
									>
										Daftar
									</Link>
								</>
							)}
							<ThemeToggle />
						</div>
					</div>
				</header>
			)}
		</>
	)
}

export default function Header() {
	return (
		<Suspense fallback={<HeaderFallback />}>
			<HeaderInner />
		</Suspense>
	)
}
