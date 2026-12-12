'use client'

import { Check, Printer } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const dataPengaduan = {
	'PGD-2610-0142': {
		judul: 'Lampu jalan padam di Jl. Raya Soreang',
		kategori: 'Penerangan jalan',
		status: 'Diproses',
		tanggalLapor: '19 Okt 2026, 08:14',
		tanggalKejadian: '12 Okt 2026',
		kecamatan: 'Soreang',
		desa: 'Pamekaran',
		alamat: 'Jl. Raya Soreang, depan Kantor Pos',
		uraian:
			'Sudah sekitar satu minggu lima lampu jalan berturut-turut padam. Kondisi jalan sangat gelap pada malam hari dan membahayakan pengendara serta pejalan kaki, terutama di sekitar penyeberangan.',
		opd: 'Dinas Perhubungan',
		sla: { batasHari: 7, terpakai: 5 },
		foto: 3,
		timeline: [
			{
				status: 'Diterima',
				waktu: '19 Okt 2026, 08:14',
				catatan:
					'Laporan Anda diterima sistem dengan nomor tiket PGD-2610-0142.'
			},
			{
				status: 'Diverifikasi',
				waktu: '19 Okt 2026, 13:40',
				catatan: 'Laporan dinyatakan valid. Lokasi dan foto bukti sesuai.'
			},
			{
				status: 'Diproses',
				waktu: '20 Okt 2026, 09:05',
				catatan:
					'Didisposisikan ke Dinas Perhubungan. Tim teknis dijadwalkan survei lokasi.'
			}
		],
		tanggapan: {
			petugas: 'Petugas Verifikasi',
			waktu: '20 Okt 2026, 09:05',
			isi: 'Terima kasih atas laporannya. Laporan telah kami teruskan ke Dinas Perhubungan dan akan ditindaklanjuti dalam waktu 7 hari kerja.'
		}
	},
	'PGD-2610-0133': {
		judul: 'Taman kota rusak, bangku patah',
		kategori: 'Taman & ruang terbuka',
		status: 'Selesai',
		tanggalLapor: '12 Okt 2026, 16:02',
		tanggalKejadian: '10 Okt 2026',
		kecamatan: 'Cileunyi',
		desa: 'Cileunyi Wetan',
		alamat: 'Taman Kota Cileunyi',
		uraian:
			'Tiga bangku taman patah dan salah satunya berpaku mencuat sehingga berbahaya bagi anak-anak.',
		opd: 'Dinas Lingkungan Hidup',
		sla: { batasHari: 7, terpakai: 4 },
		foto: 2,
		timeline: [
			{
				status: 'Diterima',
				waktu: '12 Okt 2026, 16:02',
				catatan: 'Laporan Anda diterima sistem.'
			},
			{
				status: 'Diverifikasi',
				waktu: '13 Okt 2026, 10:20',
				catatan: 'Laporan dinyatakan valid.'
			},
			{
				status: 'Diproses',
				waktu: '13 Okt 2026, 14:00',
				catatan: 'Didisposisikan ke Dinas Lingkungan Hidup.'
			},
			{
				status: 'Selesai',
				waktu: '16 Okt 2026, 11:30',
				catatan: 'Bangku telah diperbaiki dan diganti. Pekerjaan selesai.'
			}
		],
		tanggapan: {
			petugas: 'Dinas Lingkungan Hidup',
			waktu: '16 Okt 2026, 11:30',
			isi: 'Tiga bangku taman sudah diganti dengan yang baru. Terima kasih telah membantu menjaga fasilitas umum.'
		}
	}
}

const contohDefault = {
	...dataPengaduan['PGD-2610-0142'],
	judul: 'Contoh pengaduan fasilitas umum',
	kategori: 'Jalan & jembatan',
	status: 'Diverifikasi',
	timeline: dataPengaduan['PGD-2610-0142'].timeline.slice(0, 2),
	tanggapan: null
}

const urutan = ['Diterima', 'Diverifikasi', 'Diproses', 'Selesai']

const stepLabels = [
	'1. Diterima',
	'2. Diverifikasi',
	'3. Diproses OPD',
	'4. Selesai'
]

const titik = {
	Diterima: 'bg-muted-foreground',
	Diverifikasi: 'bg-info',
	Diproses: 'bg-warning',
	Selesai: 'bg-success',
	Ditolak: 'bg-destructive'
}

function statusBadgeVariant(status: string) {
	switch (status) {
		case 'Diterima':
			return 'outline' as const
		case 'Diverifikasi':
			return 'info' as const
		case 'Diproses':
			return 'amber' as const
		case 'Selesai':
			return 'success' as const
		case 'Ditolak':
			return 'destructive' as const
		default:
			return 'default' as const
	}
}

export default function DetailPengaduanPage() {
	const params = useParams()
	const id = decodeURIComponent(
		Array.isArray(params?.id) ? params.id[0] : params?.id || ''
	) as keyof typeof dataPengaduan
	const displayId = id || 'PGD-0000-0000'
	const p = dataPengaduan[id] ?? contohDefault

	const idxAktif = urutan.indexOf(p.status)
	const persenSla = Math.min(
		100,
		Math.round((p.sla.terpakai / p.sla.batasHari) * 100)
	)
	const sisaHari = Math.max(0, p.sla.batasHari - p.sla.terpakai)
	const fotoNumbers = Array.from({ length: p.foto }, (_, i) => i + 1)

	return (
		<div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-8 lg:px-20">
			{/* Breadcrumb */}
			<nav
				aria-label="Breadcrumb"
				className="flex items-center gap-2 text-xs text-muted-foreground"
			>
				<Link href="/" className="hover:text-foreground">
					Beranda
				</Link>
				<span aria-hidden="true">/</span>
				<Link href="/pengaduan" className="hover:text-foreground">
					Pengaduan Saya
				</Link>
				<span aria-hidden="true">/</span>
				<span className="font-mono font-medium text-foreground">
					{displayId}
				</span>
			</nav>

			{/* Header */}
			<div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
				<div className="min-w-0">
					<div className="flex flex-wrap items-center gap-2">
						<span className="rounded-md bg-gov-navy px-2.5 py-1 font-mono text-xs font-bold text-white">
							{displayId}
						</span>
						<Badge variant="info">Mode Anonim</Badge>
					</div>
					<h1 className="mt-2.5 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
						{p.judul}
					</h1>
					<p className="mt-1.5 text-xs text-muted-foreground">
						{p.kategori} · Dilaporkan {p.tanggalLapor} WIB
					</p>
				</div>

				<div className="flex shrink-0 flex-wrap items-center gap-2.5">
					<Badge variant={statusBadgeVariant(p.status)}>
						{p.status === 'Diproses' ? 'Sedang Diproses' : p.status}
					</Badge>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => window.print()}
					>
						<Printer className="size-3.5" aria-hidden="true" />
						Unduh Bukti PDF
					</Button>
				</div>
			</div>

			{/* 4-Step Horizontal Progress Stepper */}
			<div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-xs">
				<ol className="grid grid-cols-2 gap-4 sm:grid-cols-4">
					{urutan.map((s, i) => {
						const timelineEntry = p.timeline.find((t) => t.status === s)
						const completed =
							p.status === 'Ditolak'
								? i === 0
								: p.status === 'Selesai'
									? i <= idxAktif
									: i < idxAktif
						const current = p.status !== 'Selesai' && i === idxAktif

						return (
							<li key={s} className="relative flex flex-col items-start gap-2">
								<div className="flex w-full items-center gap-2">
									<span
										className={`flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
											completed
												? 'border-gov-navy bg-gov-navy text-white dark:border-primary dark:bg-primary'
												: current
													? 'border-primary bg-primary text-white ring-4 ring-primary/15'
													: 'border-border bg-muted text-muted-foreground'
										}`}
									>
										{completed ? (
											<Check className="size-4" aria-hidden="true" />
										) : (
											i + 1
										)}
									</span>
									{i < urutan.length - 1 && (
										<span
											aria-hidden="true"
											className={`hidden h-0.5 flex-1 sm:block ${
												completed ? 'bg-gov-navy dark:bg-primary' : 'bg-border'
											}`}
										/>
									)}
								</div>
								<div>
									<p
										className={`text-xs font-bold ${
											completed || current
												? 'text-foreground'
												: 'text-muted-foreground'
										}`}
									>
										{stepLabels[i]}
									</p>
									<p className="mt-0.5 text-[11px] text-muted-foreground">
										{timelineEntry
											? timelineEntry.waktu
											: current
												? 'Sedang berjalan'
												: 'Menunggu'}
									</p>
								</div>
							</li>
						)
					})}
				</ol>
			</div>

			{/* 2-Column Content Split */}
			<div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
				{/* Left Column */}
				<div className="space-y-6">
					{/* Uraian Pengaduan */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<h2 className="text-base font-bold text-foreground">
							Uraian Pengaduan
						</h2>
						<p className="mt-3 text-sm leading-relaxed text-muted-foreground">
							{p.uraian}
						</p>

						<dl className="mt-6 grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									TANGGAL KEJADIAN
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{p.tanggalKejadian}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									KECAMATAN
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{p.kecamatan}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									DESA / KELURAHAN
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{p.desa}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									ALAMAT LENGKAP
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{p.alamat}
								</dd>
							</div>
						</dl>
					</section>

					{/* Foto Bukti Lampiran */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<h2 className="text-base font-bold text-foreground">
							Foto Bukti Lampiran ({p.foto} Foto)
						</h2>
						<div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
							{fotoNumbers.map((num) => (
								<div
									key={`foto-bukti-${num}`}
									className="flex aspect-4/3 flex-col items-start justify-end rounded-xl border border-border bg-gov-navy p-3 text-white"
								>
									<span className="font-mono text-[11px] text-slate-300">
										foto_bukti_{num}.jpg
									</span>
								</div>
							))}
						</div>
					</section>

					{/* Tanggapan Resmi Petugas */}
					{p.tanggapan ? (
						<section className="rounded-2xl border border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/60 dark:bg-blue-950/30">
							<p className="text-[11px] font-bold uppercase tracking-wider text-primary">
								TANGGAPAN RESMI {p.tanggapan.petugas} · {p.tanggapan.waktu} WIB
							</p>
							<p className="mt-2.5 text-sm leading-relaxed text-foreground">
								{p.tanggapan.isi}
							</p>
						</section>
					) : (
						<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
							<h2 className="text-base font-bold text-foreground">
								Tanggapan Petugas
							</h2>
							<p className="mt-2 text-sm text-muted-foreground">
								Belum ada tanggapan. Petugas akan menanggapi setelah verifikasi
								selesai.
							</p>
						</section>
					)}
				</div>

				{/* Right Column */}
				<div className="space-y-6">
					{/* OPD & SLA Card */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
							OPD PENANGGUNG JAWAB
						</p>
						<h2 className="mt-1.5 text-base font-bold text-foreground">
							{p.opd} Kab. Bandung
						</h2>

						{p.status === 'Selesai' ? (
							<p className="mt-4 rounded-xl border border-blue-200 bg-gov-tint-blue px-4 py-3 text-xs font-semibold text-gov-tint-blue-fg dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
								Diselesaikan dalam {p.sla.terpakai} dari {p.sla.batasHari} hari
								kerja.
							</p>
						) : (
							<>
								<div className="mt-5 flex items-center justify-between text-xs">
									<span className="text-muted-foreground">Sisa Waktu SLA</span>
									<span className="font-bold text-primary">
										{sisaHari} hari lagi ({p.sla.terpakai}/{p.sla.batasHari}{' '}
										hari)
									</span>
								</div>
								<div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
									<div
										className={`h-full rounded-full ${
											persenSla >= 70 ? 'bg-gov-navy dark:bg-primary' : 'bg-primary'
										}`}
										style={{ width: `${persenSla}%` }}
									/>
								</div>
								<p className="mt-3 text-[11px] text-muted-foreground">
									Terpantau otomatis oleh Diskominfo Kab. Bandung
								</p>
							</>
						)}
					</section>

					{/* Linimasa Status Penanganan */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<h2 className="text-base font-bold text-foreground">
							Linimasa Status Penanganan
						</h2>
						<ol className="mt-5">
							{[...p.timeline].reverse().map((t, i, arr) => (
								<li
									key={t.status + t.waktu}
									className="relative pb-6 pl-6 last:pb-0"
								>
									{i < arr.length - 1 && (
										<span
											aria-hidden="true"
											className="absolute top-3 left-1 h-full w-px bg-border"
										/>
									)}
									<span
										aria-hidden="true"
										className={`absolute top-1.5 left-0 size-2.5 rounded-full ${titik[t.status as keyof typeof titik]}`}
									/>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<p className="text-xs font-bold text-foreground">
											{t.status}
										</p>
										<p className="text-[11px] text-muted-foreground">
											{t.waktu}
										</p>
									</div>
									<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
										{t.catatan}
									</p>
								</li>
							))}
						</ol>
					</section>
				</div>
			</div>
		</div>
	)
}
