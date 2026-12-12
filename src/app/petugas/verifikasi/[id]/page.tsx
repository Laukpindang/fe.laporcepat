'use client'

import { ArrowLeft, Check, CheckCircle2, Info, ShieldCheck, X } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { OPD_OPTIONS } from '@/const/opd'
import { getAccount, type User } from '@/lib/getAkun'
import {
	getPengaduan,
	initialLaporanPengaduan,
	type Pengaduan
} from '@/lib/getPengaduan'
import { formatShortMonthDate } from '@/lib/utils'

const PRIORITAS = ['Rendah', 'Normal', 'Tinggi', 'Mendesak'] as const
const ALASAN_PENOLAKAN = [
	'Bukan wewenang pemerintah Kabupaten Bandung',
	'Informasi pengaduan tidak lengkap/jelas',
	'Laporan duplikat',
	'Bukti tidak sesuai',
	'Lainnya'
] as const

export default function VerifikasiDetail() {
	const params = useParams()
	const id = decodeURIComponent(
		Array.isArray(params?.id) ? params.id[0] : params?.id || ''
	)

	const [lists, setLists] = useState<Pengaduan[]>([])
	const [accounts, setAccounts] = useState<User[]>([])
	const [loading, setLoading] = useState(true)

	const [decisionTab, setDecisionTab] = useState<'valid' | 'tidak-valid'>('valid')
	const [disposisiOpd, setDisposisiOpd] = useState<string>(OPD_OPTIONS[0])
	const [prioritas, setPrioritas] =
		useState<(typeof PRIORITAS)[number]>('Tinggi')
	const [alasanTolak, setAlasanTolak] = useState<string>(ALASAN_PENOLAKAN[0])
	const [catatan, setCatatan] = useState('')
	const [statusOverride, setStatusOverride] = useState<string | null>(null)
	const [feedback, setFeedback] = useState<{
		tone: 'success' | 'destructive' | 'info'
		message: string
	} | null>(null)

	useEffect(() => {
		Promise.all([getPengaduan(), getAccount()])
			.then(([pengaduanData, accountData]) => {
				setLists(pengaduanData)
				setAccounts(accountData)
				const match = pengaduanData.find((p) => p.id === id)
				if (match?.opd) {
					setDisposisiOpd(match.opd)
				}
			})
			.catch(console.error)
			.finally(() => setLoading(false))
	}, [id])

	const pengaduan = lists.find((p) => p.id === id) ?? initialLaporanPengaduan
	const akun = accounts.find((a) => a.id === pengaduan.pelapor)
	const displayStatus = statusOverride ?? (pengaduan.status || 'Diterima')

	const handleApprove = () => {
		setStatusOverride('Diverifikasi')
		setFeedback({
			tone: 'success',
			message: `Laporan ${id} berhasil diverifikasi dan didisposisikan ke ${disposisiOpd} dengan prioritas ${prioritas}.`
		})
	}

	const handleReject = () => {
		setStatusOverride('Ditolak')
		setFeedback({
			tone: 'destructive',
			message: `Laporan ${id} ditolak dengan alasan: "${alasanTolak}". Notifikasi dikirim ke pelapor.`
		})
	}

	const handleClarification = () => {
		setFeedback({
			tone: 'info',
			message: `Permintaan klarifikasi / foto tambahan untuk tiket ${id} telah dikirim ke pelapor.`
		})
	}

	const statusVariant =
		displayStatus === 'Ditolak'
			? 'destructive'
			: displayStatus === 'Selesai'
				? 'success'
				: displayStatus === 'Diproses'
					? 'indigo'
					: displayStatus === 'Diverifikasi'
						? 'info'
						: 'amber'

	return (
		<div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-8 lg:px-20">
			<Link
				href="/petugas?tab=verifikasi"
				className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
			>
				<ArrowLeft className="size-3.5" aria-hidden="true" />
				Kembali ke Antrean Verifikasi
			</Link>

			{/* Header */}
			<div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
				<div className="min-w-0">
					<div className="flex flex-wrap items-center gap-2">
						<span className="rounded-md bg-gov-navy px-2.5 py-1 font-mono text-xs font-bold text-white">
							{id || 'PGD-0000-0000'}
						</span>
						<Badge variant={statusVariant}>{displayStatus}</Badge>
						<Badge variant="info">Mode Anonim Aktif (Identitas Terlindungi)</Badge>
					</div>

					<h1 className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
						{loading
							? 'Memuat detail pengaduan...'
							: pengaduan.judul || `Pengaduan ${id}`}
					</h1>
				</div>

				<Badge variant="amber" className="shrink-0">
					Tenggat Verifikasi: Sisa 18 Jam Kerja
				</Badge>
			</div>

			{feedback && (
				<output
					className={`mt-5 flex w-full items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold ${
						feedback.tone === 'success'
							? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
							: feedback.tone === 'destructive'
								? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
								: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300'
					}`}
				>
					<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
					<span>{feedback.message}</span>
				</output>
			)}

			{/* 2-Column Layout */}
			<div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
				{/* Left Column */}
				<div className="space-y-6">
					{/* Uraian & Lampiran */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
							<h2 className="text-base font-bold text-foreground">
								Uraian Laporan &amp; Lampiran Bukti Warga
							</h2>
							<span className="text-xs font-medium text-muted-foreground">
								Kategori: {pengaduan.kategori || '-'}
							</span>
						</div>

						<p className="mt-4 text-sm leading-relaxed text-muted-foreground">
							{pengaduan.deskripsi ||
								'Belum ada uraian laporan yang dimuat untuk nomor tiket ini.'}
						</p>

						<dl className="mt-6 grid gap-4 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-3">
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									TANGGAL KEJADIAN
								</dt>
								<dd className="mt-1 text-xs font-bold text-foreground">
									{pengaduan.tanggalMasuk
										? formatShortMonthDate(pengaduan.tanggalMasuk)
										: '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									KECAMATAN
								</dt>
								<dd className="mt-1 text-xs font-bold text-foreground">
									Kec. {pengaduan.kecamatan || '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									ALAMAT LOKASI
								</dt>
								<dd className="mt-1 text-xs font-bold text-foreground">
									{pengaduan.alamat || '-'}
								</dd>
							</div>
						</dl>

						<div className="mt-4 grid gap-3 sm:grid-cols-3">
							<div className="flex h-20 flex-col justify-end rounded-xl bg-gov-navy p-3 text-white">
								<span className="text-xs font-semibold">[IMG] Foto Bukti #1</span>
								<span className="text-[11px] text-slate-300">
									Exif GPS Terverifikasi
								</span>
							</div>
							<div className="flex h-20 flex-col justify-end rounded-xl bg-gov-navy p-3 text-white">
								<span className="text-xs font-semibold">[IMG] Foto Bukti #2</span>
								<span className="text-[11px] text-slate-300">
									Area Sekitar Lokasi
								</span>
							</div>
							<div className="flex h-20 flex-col justify-end rounded-xl border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
								<span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
									[MAP] Pin Lokasi GIS
								</span>
								<span className="text-[11px] text-emerald-700 dark:text-emerald-400">
									Kec. {pengaduan.kecamatan || 'Kab. Bandung'}
								</span>
							</div>
						</div>
					</section>

					{/* Data Pelapor */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
							<h2 className="text-base font-bold text-foreground">
								Data Pelapor &amp; Perlindungan Privasi
							</h2>
							<Badge variant="success">
								<ShieldCheck className="size-3" aria-hidden="true" />
								Terverifikasi NIK / SSO Warga
							</Badge>
						</div>

						<dl className="mt-4 grid gap-4 sm:grid-cols-3">
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									NAMA PELAPOR
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{akun?.nama ?? 'Warga Terverifikasi'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									NO. PONSEL / WHATSAPP
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{akun?.nomorPonsel ?? '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									EMAIL KONTAK
								</dt>
								<dd className="mt-1 truncate text-sm font-semibold text-foreground">
									{akun?.email ?? '-'}
								</dd>
							</div>
						</dl>

						<p className="mt-4 text-[11px] text-muted-foreground">
							Akses identitas hanya dibuka untuk petugas verifikator internal
							sesuai UU No. 14/2008 KIP Pasal 17 dan tidak dipublikasikan ke
							halaman warga.
						</p>
					</section>

					{/* Riwayat Status */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<div className="flex items-center justify-between gap-2">
							<h2 className="text-base font-bold text-foreground">
								Riwayat Status &amp; Jejak Audit Sistem
							</h2>
							<span className="text-xs font-semibold text-gov-emerald">
								3 Tahap Tercatat Otomatis
							</span>
						</div>

						<ol className="mt-5 space-y-4">
							<li className="flex items-start gap-3">
								<span className="mt-1 size-2.5 shrink-0 rounded-full bg-gov-emerald" />
								<div>
									<p className="text-xs font-bold text-foreground">
										Laporan Diterima &amp; Tiket Diterbitkan (
										{pengaduan.tanggalMasuk
											? formatShortMonthDate(pengaduan.tanggalMasuk)
											: '-'}
										)
									</p>
									<p className="mt-0.5 text-xs text-muted-foreground">
										Sistem LaporCepat · Pemeriksaan duplikasi otomatis lulus.
									</p>
								</div>
							</li>
							<li className="flex items-start gap-3">
								<span className="mt-1 size-2.5 shrink-0 rounded-full bg-primary" />
								<div>
									<p className="text-xs font-bold text-foreground">
										Kelengkapan Bukti &amp; Koordinat Tervalidasi
									</p>
									<p className="mt-0.5 text-xs text-muted-foreground">
										Otomatis · Foto lampiran &amp; koordinat kecamatan tercatat.
									</p>
								</div>
							</li>
							<li className="flex items-start gap-3">
								<span className="mt-1 size-2.5 shrink-0 rounded-full bg-gov-amber" />
								<div>
									<p className="text-xs font-bold text-foreground">
										Status Terkini: {displayStatus}
									</p>
									<p className="mt-0.5 text-xs text-muted-foreground">
										Verifikator · Menunggu atau tercatat pada panel keputusan
										disposisi OPD.
									</p>
								</div>
							</li>
						</ol>
					</section>
				</div>

				{/* Right Column: Decision Panel */}
				<aside className="rounded-2xl border border-border bg-card p-6 shadow-xs">
					<h2 className="text-base font-bold text-foreground">
						Keputusan Verifikasi &amp; Disposisi OPD
					</h2>

					{/* Mode Toggle */}
					<div className="mt-4 grid grid-cols-2 gap-2">
						<button
							type="button"
							onClick={() => setDecisionTab('valid')}
							aria-pressed={decisionTab === 'valid'}
							className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors ${
								decisionTab === 'valid'
									? 'border-primary bg-accent text-primary'
									: 'border-border bg-background text-muted-foreground hover:text-foreground'
							}`}
						>
							<Check className="size-3.5" aria-hidden="true" />
							Valid &amp; Disposisi
						</button>
						<button
							type="button"
							onClick={() => setDecisionTab('tidak-valid')}
							aria-pressed={decisionTab === 'tidak-valid'}
							className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors ${
								decisionTab === 'tidak-valid'
									? 'border-destructive bg-destructive/10 text-destructive'
									: 'border-border bg-background text-muted-foreground hover:text-foreground'
							}`}
						>
							<X className="size-3.5" aria-hidden="true" />
							Tidak Valid (Tolak)
						</button>
					</div>

					{decisionTab === 'valid' ? (
						<div className="mt-5 space-y-5">
							<Field>
								<FieldLabel htmlFor="opd-disposisi">
									Instansi / OPD Tujuan Disposisi *
								</FieldLabel>
								<Select
									value={disposisiOpd}
									onValueChange={(val) => {
										if (val) setDisposisiOpd(val)
									}}
								>
									<SelectTrigger
										id="opd-disposisi"
										className="h-10 w-full bg-background"
									>
										<SelectValue placeholder="Pilih perangkat daerah..." />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{OPD_OPTIONS.map((o) => (
												<SelectItem key={o} value={o}>
													{o} Kab. Bandung
												</SelectItem>
											))}
										</SelectGroup>
									</SelectContent>
								</Select>
							</Field>

							<div>
								<p className="text-xs font-medium text-foreground">
									Tingkat Prioritas Penanganan *
								</p>
								<div className="mt-2 grid grid-cols-4 gap-2">
									{PRIORITAS.map((p) => {
										const active = prioritas === p
										return (
											<button
												key={p}
												type="button"
												onClick={() => setPrioritas(p)}
												aria-pressed={active}
												className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
													active
														? p === 'Mendesak'
															? 'border-destructive bg-destructive/10 text-destructive'
															: 'border-gov-amber bg-amber-50 text-gov-amber dark:bg-amber-950/40'
														: 'border-border bg-background text-muted-foreground hover:text-foreground'
												}`}
											>
												{p}
											</button>
										)
									})}
								</div>
							</div>

							<div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
								<Info
									className="mt-0.5 size-4 shrink-0 text-primary"
									aria-hidden="true"
								/>
								<p>
									Target SLA Kategori:{' '}
									<strong>Maks. 2 Hari Respons Awal</strong>. Mode
									&ldquo;Tidak Valid&rdquo; menyediakan alasan baku sesuai SOP.
								</p>
							</div>

							<Field>
								<FieldLabel htmlFor="catatan-valid">
									Tanggapan Resmi &amp; Instruksi ke OPD *
								</FieldLabel>
								<Textarea
									id="catatan-valid"
									rows={4}
									value={catatan}
									onChange={(e) => setCatatan(e.target.value)}
									placeholder="Catatan yang diberikan kepada pelapor dan instruksi tindak lanjut untuk OPD..."
									className="bg-background"
								/>
							</Field>

							<div className="space-y-2.5 pt-1">
								<Button
									type="button"
									size="lg"
									className="w-full"
									onClick={handleApprove}
								>
									Simpan Keputusan &amp; Disposisi ke OPD
								</Button>
								<Button
									type="button"
									variant="outline"
									className="w-full"
									onClick={handleClarification}
								>
									Minta Klarifikasi / Foto Tambahan ke Warga
								</Button>
							</div>
						</div>
					) : (
						<div className="mt-5 space-y-5">
							<Field>
								<FieldLabel htmlFor="alasan-tolak">
									Alasan Penolakan *
								</FieldLabel>
								<Select
									value={alasanTolak}
									onValueChange={(val) => {
										if (val) setAlasanTolak(val)
									}}
								>
									<SelectTrigger
										id="alasan-tolak"
										className="h-10 w-full bg-background"
									>
										<SelectValue placeholder="Pilih alasan penolakan..." />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{ALASAN_PENOLAKAN.map((o) => (
												<SelectItem key={o} value={o}>
													{o}
												</SelectItem>
											))}
										</SelectGroup>
									</SelectContent>
								</Select>
							</Field>

							<Field>
								<FieldLabel htmlFor="catatan-tolak">
									Catatan untuk Pelapor *
								</FieldLabel>
								<Textarea
									id="catatan-tolak"
									rows={4}
									value={catatan}
									onChange={(e) => setCatatan(e.target.value)}
									placeholder="Jelaskan alasan penolakan dan saran tindak lanjut bagi warga..."
									className="bg-background"
								/>
							</Field>

							<Button
								type="button"
								variant="destructive"
								size="lg"
								className="w-full"
								onClick={handleReject}
							>
								Tolak Pengaduan
							</Button>
						</div>
					)}
				</aside>
			</div>
		</div>
	)
}
