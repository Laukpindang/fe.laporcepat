'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import { logout } from '@/server/auth'
import { GovBrandLockup } from './gov-emblem'
import { ThemeToggle } from './theme-toggle'
import { toast } from './ui/toast'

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
	const {
		data: session,
		isPending: isSessionPending,
		refetch: refetchSession
	} = authClient.useSession()
	const [drawerOpen, setDrawerOpen] = useState(false)

	const drawerRef = useRef<HTMLDialogElement>(null)
	const scrollerRef = useRef<HTMLDivElement>(null)
	const sheetRef = useRef<HTMLElement>(null)

	const logged = Boolean(session?.user)
	const role: AuthRole | null = session?.user
		? session.user.role === 'ADMIN'
			? 'admin'
			: session.user.role === 'OPD'
				? 'petugas'
				: 'masyarakat'
		: null
	const userName = session?.user.name ?? ''
	const userInitials = userName
		.split(' ')
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0].toUpperCase())
		.join('')

	// Login/registrasi/logout berjalan di server action, jadi sesi di client
	// perlu dimuat ulang setiap pindah halaman atau saat profil diperbarui
	useEffect(() => {
		if (pathname) void refetchSession()
	}, [pathname, refetchSession])

	useEffect(() => {
		const handleSessionUpdated = () => {
			void refetchSession()
		}
		window.addEventListener('laporcepat:session-updated', handleSessionUpdated)
		return () => {
			window.removeEventListener(
				'laporcepat:session-updated',
				handleSessionUpdated
			)
		}
	}, [refetchSession])

	const handleLogout = async () => {
		const res = await logout()
		if (res.success) {
			await refetchSession()
			router.push('/login')
		} else {
			toast.add({
				title: 'Gagal logout',
				description: res.error,
				type: 'error'
			})
		}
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

	const mobileNavLinkClass = (active: boolean) =>
		`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
			active
				? 'bg-gov-tint-blue text-gov-tint-blue-fg font-semibold dark:bg-blue-950/70 dark:text-blue-200'
				: 'text-foreground hover:bg-muted'
		}`

	const openDrawer = useCallback(async () => {
		const drawer = drawerRef.current
		const scroller = scrollerRef.current
		if (!drawer || !scroller) return
		if (!drawer.open) {
			drawer.showModal()
		}
		scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' })
		await new Promise((r) =>
			requestAnimationFrame(() => requestAnimationFrame(r))
		)
		scroller.scrollTo({ left: 0, behavior: 'auto' })
	}, [])

	const closeDrawer = useCallback(() => {
		const drawer = drawerRef.current
		const scroller = scrollerRef.current
		if (!drawer || !scroller || !drawer.open) return
		scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' })
	}, [])

	useEffect(() => {
		const drawer = drawerRef.current
		const scroller = scrollerRef.current
		const sheet = sheetRef.current
		if (!drawer || !scroller || !sheet) return

		const visibleThreshold = 1 / Math.max(window.innerWidth, 320)
		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries.at(-1)
				if (!entry) return
				if (entry.intersectionRatio < visibleThreshold) {
					if (drawer.open) drawer.close()
					setDrawerOpen(false)
				} else if (entry.intersectionRatio >= 0.99) {
					setDrawerOpen(true)
				}
			},
			{ root: drawer, threshold: [visibleThreshold, 0.99] }
		)
		observer.observe(sheet)

		const onScroll = !CSS.supports('animation-timeline: scroll()')
			? () => {
					const w = sheet.offsetWidth || 1
					const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / w))
					drawer.style.setProperty('--drawer-backdrop', String(ratio))
				}
			: null
		if (onScroll) {
			scroller.addEventListener('scroll', onScroll, { passive: true })
		}

		return () => {
			observer.disconnect()
			if (onScroll) {
				scroller.removeEventListener('scroll', onScroll)
			}
		}
	}, [])

	useEffect(() => {
		if (Boolean(pathname) || Boolean(tab)) {
			closeDrawer()
		}
	}, [pathname, tab, closeDrawer])

	const navItems = showPetugasChrome
		? [
				{
					href: '/petugas?tab=verifikasi',
					label: 'Verifikasi',
					active:
						pathname.startsWith('/petugas/verifikasi') ||
						(pathname === '/petugas' && (!tab || tab === 'verifikasi'))
				},
				{
					href: '/petugas?tab=sla',
					label: 'Monitoring SLA',
					active: tab === 'sla'
				},
				{
					href: '/petugas?tab=log',
					label: 'Log Pengaduan',
					active: tab === 'log'
				}
			]
		: showAdminChrome
			? [
					{
						href: '/admin?tab=dashboard',
						label: 'Dashboard',
						active: !tab || tab === 'dashboard'
					},
					{
						href: '/admin?tab=pengguna',
						label: 'Manajemen Pengguna',
						active: tab === 'pengguna'
					}
				]
			: isPetugasSession
				? [
						{ href: '/', label: 'Beranda', active: pathname === '/' },
						{
							href: '/petugas',
							label: 'Portal Petugas',
							active: isPetugasRoute
						},
						{ href: '/#lacak', label: 'Lacak Pengaduan', active: false }
					]
				: isAdminSession
					? [
							{ href: '/', label: 'Beranda', active: pathname === '/' },
							{ href: '/admin', label: 'Portal Admin', active: isAdminRoute },
							{ href: '/#lacak', label: 'Lacak Pengaduan', active: false }
						]
					: isCitizenSession
						? [
								{ href: '/', label: 'Beranda', active: pathname === '/' },
								{
									href: '/pengaduan',
									label: 'Pengaduan Saya',
									active:
										pathname === '/pengaduan' ||
										(pathname.startsWith('/pengaduan/') &&
											pathname !== '/pengaduan/baru')
								},
								{
									href: '/pengaduan/baru',
									label: 'Buat Pengaduan',
									active: pathname === '/pengaduan/baru'
								},
								{ href: '/#lacak', label: 'Lacak Tiket', active: false }
							]
						: [
								{ href: '/', label: 'Beranda', active: pathname === '/' },
								{ href: '/#alur', label: 'Alur Pengaduan', active: false },
								{ href: '/#lacak', label: 'Lacak Pengaduan', active: false },
								{
									href: '/#kategori',
									label: 'Transparansi SLA',
									active: false
								},
								{
									href: '/#informasi-publik',
									label: 'PPID & Regulasi',
									active: false
								}
							]

	return (
		<>
			<div className="w-full bg-gov-navy pt-[env(safe-area-inset-top,0px)] text-[11px] text-slate-200">
				<div className="mx-auto flex min-h-10 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-8 lg:px-20">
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
					<div className="mx-auto flex min-h-16 max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:min-h-20 sm:px-8 lg:px-20">
						<Link
							href={brandHref}
							className="min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
						>
							<GovBrandLockup subtitle={brandSubtitle} />
						</Link>

						<nav
							aria-label="Navigasi utama"
							className="hidden items-center gap-6 text-sm font-medium lg:flex"
						>
							{navItems.map((item) => (
								<Link
									key={item.href}
									href={item.href}
									aria-current={item.active ? 'page' : undefined}
									className={navLinkClass(item.active)}
								>
									{item.label}
								</Link>
							))}
						</nav>

						<div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
							{isPetugasSession ? (
								<>
									<Link
										href="/petugas"
										className="hidden items-center gap-2 rounded-full border border-border bg-secondary/60 py-1 pr-3 pl-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary sm:inline-flex"
									>
										<span className="flex size-7 items-center justify-center rounded-full bg-gov-navy text-[11px] font-bold text-white">
											{userInitials}
										</span>
										<span className="max-w-[180px] truncate">
											{userName} · Verifikator
										</span>
									</Link>
									<Button
										variant="outline"
										size="sm"
										type="button"
										onClick={handleLogout}
										className="hidden lg:inline-flex"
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
											{userInitials}
										</span>
										<span className="max-w-[180px] truncate">
											{userName} · Admin
										</span>
									</Link>
									<Button
										variant="outline"
										size="sm"
										type="button"
										onClick={handleLogout}
										className="hidden lg:inline-flex"
									>
										Keluar
									</Button>
								</>
							) : isCitizenSession ? (
								<>
									<Link
										href="/profil"
										className="hidden items-center gap-2 rounded-full border border-border bg-secondary/60 py-1 pr-3 pl-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary sm:inline-flex"
									>
										<span className="flex size-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
											{userInitials}
										</span>
										<span className="max-w-[180px] truncate">{userName}</span>
									</Link>
									<Button
										variant="outline"
										size="sm"
										type="button"
										onClick={handleLogout}
										className="hidden lg:inline-flex"
									>
										Keluar
									</Button>
								</>
							) : isSessionPending ? (
								<div
									aria-hidden="true"
									className="hidden h-8 w-36 rounded-full bg-muted/60 sm:block"
								/>
							) : (
								<div className="hidden items-center gap-2 sm:flex">
									<Link
										href="/login"
										className={buttonVariants({
											variant: 'outline',
											size: 'sm'
										})}
									>
										Masuk
									</Link>
									<Link
										href="/register"
										className={buttonVariants({
											variant: 'default',
											size: 'sm'
										})}
									>
										Daftar
									</Link>
								</div>
							)}
							<ThemeToggle />
							<Button
								type="button"
								variant="outline"
								size="icon"
								aria-label="Buka menu navigasi"
								aria-expanded={drawerOpen}
								aria-controls="mobile-nav-drawer"
								onClick={openDrawer}
								className="lg:hidden"
							>
								<Menu className="size-4" aria-hidden="true" />
							</Button>
						</div>
					</div>
				</header>
			)}

			{!isAuthRoute && (
				<dialog
					ref={drawerRef}
					id="mobile-nav-drawer"
					aria-label="Menu navigasi mobile"
					className="mobile-drawer"
					onClick={(e) => {
						if (
							sheetRef.current &&
							!sheetRef.current.contains(e.target as Node)
						) {
							closeDrawer()
						}
					}}
					onKeyDown={(e) => {
						if (e.key === 'Escape') {
							e.preventDefault()
							closeDrawer()
						}
					}}
					onCancel={(e) => {
						if (e.cancelable) {
							e.preventDefault()
							closeDrawer()
						}
					}}
				>
					<div ref={scrollerRef} className="mobile-drawer-scroller">
						<nav
							ref={sheetRef}
							aria-label="Navigasi mobile"
							className="mobile-drawer-sheet border-r border-border bg-card text-foreground shadow-2xl"
						>
							<div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
								<Link href={brandHref} onClick={closeDrawer}>
									<GovBrandLockup subtitle={brandSubtitle} />
								</Link>
								<Button
									type="button"
									variant="ghost"
									size="icon"
									aria-label="Tutup menu navigasi"
									autoFocus
									onClick={closeDrawer}
								>
									<X className="size-4" aria-hidden="true" />
								</Button>
							</div>

							<div className="flex flex-col gap-1.5 px-3 py-4">
								{navItems.map((item) => (
									<Link
										key={`mobile-${item.href}`}
										href={item.href}
										aria-current={item.active ? 'page' : undefined}
										onClick={closeDrawer}
										className={mobileNavLinkClass(item.active)}
									>
										<span>{item.label}</span>
									</Link>
								))}
							</div>

							<div className="space-y-3 border-t border-border p-4">
								{logged ? (
									<>
										<Link
											href={
												isPetugasSession
													? '/petugas'
													: isAdminSession
														? '/admin'
														: '/profil'
											}
											onClick={closeDrawer}
											className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3 text-xs font-semibold text-foreground"
										>
											<span className="flex size-8 items-center justify-center rounded-full bg-gov-navy text-xs font-bold text-white">
												{userInitials}
											</span>
											<div className="min-w-0">
												<p className="truncate font-bold">{userName}</p>
												<p className="text-[11px] font-normal text-muted-foreground">
													{isPetugasSession
														? 'Petugas Verifikator'
														: isAdminSession
															? 'Administrator Sistem'
															: 'Warga Terverifikasi'}
												</p>
											</div>
										</Link>
										<Button
											type="button"
											variant="outline"
											className="w-full justify-center"
											onClick={() => {
												closeDrawer()
												handleLogout()
											}}
										>
											Keluar dari Akun
										</Button>
									</>
								) : (
									<div className="grid grid-cols-2 gap-2.5">
										<Link
											href="/login"
											onClick={closeDrawer}
											className={buttonVariants({
												variant: 'outline',
												className: 'w-full justify-center'
											})}
										>
											Masuk
										</Link>
										<Link
											href="/register"
											onClick={closeDrawer}
											className={buttonVariants({
												variant: 'default',
												className: 'w-full justify-center'
											})}
										>
											Daftar
										</Link>
									</div>
								)}
								<a
									href="tel:112"
									className={buttonVariants({
										variant: 'navy',
										size: 'sm',
										className: 'w-full justify-center'
									})}
								>
									Bandung Siaga · Darurat 112
								</a>
							</div>
						</nav>
					</div>
				</dialog>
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
