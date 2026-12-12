'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { GovBrandLockup } from './gov-emblem'

const ecosystemPartners = [
	'Pemkab Bandung',
	'Diskominfo Kab. Bandung',
	'SP4N-LAPOR!',
	'Komdigi RI',
	'BSrE BSSN'
]

export default function Footer() {
	const pathname = usePathname() || '/'

	if (pathname === '/') {
		return (
			<footer className="w-full text-slate-300">
				{/* Ecosystem & Oversight Strip */}
				<div className="border-t border-white/10 bg-[#0E2750]">
					<div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8 lg:px-20">
						<span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
							EKOSISTEM &amp; PENGAWASAN LAYANAN:
						</span>
						<div className="flex flex-wrap items-center gap-2">
							{ecosystemPartners.map((partner) => (
								<span
									key={partner}
									className="rounded-md border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200"
								>
									{partner}
								</span>
							))}
						</div>
					</div>
				</div>

				{/* Main 4-Column Government Footer */}
				<div className="border-t border-white/10 bg-gov-navy-deep">
					<div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_0.9fr_0.9fr_1fr] lg:px-20">
						<div>
							<GovBrandLockup tone="inverse" />
							<p className="mt-4 text-xs leading-relaxed text-slate-300">
								Komplek Pemerintah Kabupaten Bandung
								<br />
								Jl. Raya Soreang KM. 17, Pamekaran, Kec. Soreang,
								<br />
								Kabupaten Bandung, Jawa Barat 40912
							</p>
							<p className="mt-3 text-xs leading-relaxed text-slate-400">
								Telepon: (022) 5891183 · Darurat: 112
								<br />
								Email: laporcepat@bandungkab.go.id
								<br />
								Verifikasi: Senin–Jumat, 08.00–16.00 WIB
							</p>
						</div>

						<div>
							<h2 className="text-xs font-bold uppercase tracking-wider text-white">
								Layanan Pengaduan
							</h2>
							<ul className="mt-4 space-y-2.5 text-xs text-slate-300">
								<li>
									<Link href="/pengaduan/baru" className="hover:text-white">
										Buat Pengaduan Baru
									</Link>
								</li>
								<li>
									<Link href="/#lacak" className="hover:text-white">
										Lacak Status Tiket
									</Link>
								</li>
								<li>
									<Link href="/#alur" className="hover:text-white">
										Alur &amp; Standar SLA
									</Link>
								</li>
								<li>
									<Link href="/#kategori" className="hover:text-white">
										Kategori Fasilitas Umum
									</Link>
								</li>
								<li>
									<Link href="/#faq" className="hover:text-white">
										Pertanyaan Umum (FAQ)
									</Link>
								</li>
							</ul>
						</div>

						<div>
							<h2 className="text-xs font-bold uppercase tracking-wider text-white">
								Transparansi &amp; Ekosistem
							</h2>
							<ul className="mt-4 space-y-2.5 text-xs text-slate-300">
								<li>
									<Link href="/#informasi-publik" className="hover:text-white">
										PPID Kabupaten Bandung
									</Link>
								</li>
								<li>
									<Link href="/pengaduan" className="hover:text-white">
										Daftar Pengaduan Saya
									</Link>
								</li>
								<li>
									<Link href="/#peta" className="hover:text-white">
										Peta Sebaran Wilayah
									</Link>
								</li>
								<li>
									<Link href="/login" className="hover:text-white">
										Masuk Portal Warga &amp; Petugas
									</Link>
								</li>
								<li>
									<Link href="/register" className="hover:text-white">
										Registrasi Akun Warga
									</Link>
								</li>
							</ul>
						</div>

						<div>
							<h2 className="text-xs font-bold uppercase tracking-wider text-white">
								Statistik Portal &amp; Media Sosial
							</h2>
							<div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-xs">
								<div className="flex items-center justify-between">
									<span className="text-slate-400">Pengunjung Hari Ini</span>
									<span className="font-bold tabular-nums text-white">
										3.412
									</span>
								</div>
								<div className="flex items-center justify-between">
									<span className="text-slate-400">Bulan Ini</span>
									<span className="font-semibold tabular-nums text-white">
										84.920
									</span>
								</div>
								<div className="flex items-center justify-between">
									<span className="text-slate-400">Total Kunjungan</span>
									<span className="font-semibold tabular-nums text-white">
										1.482.615
									</span>
								</div>
							</div>
							<div className="mt-3 flex items-center gap-2">
								{['IG', 'X', 'YT', 'FB'].map((soc) => (
									<span
										key={soc}
										className="flex size-8 items-center justify-center rounded-md border border-white/15 bg-white/5 text-[11px] font-bold text-slate-200"
									>
										{soc}
									</span>
								))}
							</div>
						</div>
					</div>

					<div className="border-t border-white/10">
						<div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs text-slate-400 sm:flex-row sm:px-8 sm:text-left lg:px-20">
							<p>
								© 2026 Pemerintah Kabupaten Bandung · Diskominfo Kabupaten
								Bandung.
							</p>
							<p>
								Peta Situs · Kebijakan Privasi · Syarat &amp; Ketentuan · ID |
								EN
							</p>
						</div>
					</div>
				</div>
			</footer>
		)
	}

	const isPetugasRoute = pathname.startsWith('/petugas')
	const isAdminRoute = pathname.startsWith('/admin')
	const isAuthRoute = pathname === '/login' || pathname === '/register'

	const leftText = isPetugasRoute
		? '© 2026 Pemerintah Kabupaten Bandung · Diskominfo · Portal Internal Verifikator'
		: isAdminRoute
			? '© 2026 Pemerintah Kabupaten Bandung · Diskominfo · Portal Administrator Eksekutif'
			: isAuthRoute
				? '© 2026 Pemerintah Kabupaten Bandung · Diskominfo Kabupaten Bandung'
				: '© 2026 Pemerintah Kabupaten Bandung · Diskominfo Kabupaten Bandung · Komplek Pemkab Soreang'

	const rightText = isPetugasRoute
		? 'Terintegrasi SP4N-LAPOR! · SOP Verifikasi & Disposisi v2.4'
		: isAdminRoute
			? 'Terintegrasi SP4N-LAPOR! · Tata Kelola Data Layanan Publik v2.4'
			: isAuthRoute
				? 'Bantuan · Kebijakan Privasi · Darurat 112'
				: 'PPID · JDIH · Kebijakan Privasi · Darurat 112'

	return (
		<footer className="w-full border-t border-white/10 bg-gov-navy-deep text-slate-300">
			<div className="mx-auto flex min-h-14 max-w-[1440px] flex-col items-center justify-between gap-2 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs sm:flex-row sm:px-8 sm:text-left lg:px-20">
				<p>{leftText}</p>
				<p className="text-slate-400">{rightText}</p>
			</div>
		</footer>
	)
}
