'use client'

import {
	ArrowLeft,
	Check,
	CheckCircle2,
	Info,
	ShieldCheck,
	X
} from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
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
import { formatShortMonthDate } from '@/lib/utils'
import {
	ALASAN_PENOLAKAN_OPTIONS,
	VERIFIKASI_PRIORITY_UI,
	type VerifikasiPriorityUi
} from '@/schemas/verifikasi.schema'
import {
	clarifyComplaint,
	dispatchComplaint,
	getActiveDepartments,
	getReporterContact,
	getVerificationDetail,
	type ReporterContactData,
	rejectComplaint,
	type VerificationDetailData
} from '@/server/verifikasi'

interface DepartmentOption {
	id: string
	code: string
	name: string
}

function mapStatusLabel(status: VerificationDetailData['status']): string {
	switch (status) {
		case 'MENUNGGU':
			return 'Diterima'
		case 'DIPROSES':
			return 'Diproses'
		case 'SELESAI':
			return 'Selesai'
		case 'DITOLAK':
			return 'Ditolak'
	}
}

function mapDbPriorityToUi(
	p: VerificationDetailData['prioritas']
): VerifikasiPriorityUi {
	switch (p) {
		case 'RENDAH':
			return 'Rendah'
		case 'SEDANG':
			return 'Sedang'
		case 'TINGGI':
			return 'Tinggi'
		case 'DARURAT':
			return 'Darurat'
	}
}

function formatDateTimeId(iso: string): string {
	const d = new Date(iso)
	if (Number.isNaN(d.getTime())) return '-'
	return d.toLocaleString('id-ID', {
		day: '2-digit',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		timeZone: 'Asia/Jakarta'
	})
}

export default function VerifikasiDetail() {
	const params = useParams()
	const id = decodeURIComponent(
		Array.isArray(params?.id) ? params.id[0] : params?.id || ''
	)

	const [detail, setDetail] = useState<VerificationDetailData | null>(null)
	const [kontak, setKontak] = useState<ReporterContactData | null>(null)
	const [departments, setDepartments] = useState<DepartmentOption[]>([])
	const [loading, setLoading] = useState(true)
	const [loadError, setLoadError] = useState<string | null>(null)
	const [submitting, setSubmitting] = useState(false)

	const [decisionTab, setDecisionTab] = useState<'valid' | 'tidak-valid'>('valid')
	const [departmentId, setDepartmentId] = useState<string>('')
	const [prioritas, setPrioritas] = useState<VerifikasiPriorityUi>('Sedang')
	const [alasanTolak, setAlasanTolak] = useState<string>(
		ALASAN_PENOLAKAN_OPTIONS[0]
	)
	const [catatan, setCatatan] = useState('')
	const [feedback, setFeedback] = useState<{
		tone: 'success' | 'destructive' | 'info'
		message: string
	} | null>(null)

	const loadData = useCallback(async () => {
		if (!id) return
		setLoading(true)
		setLoadError(null)

		try {
			const [detailRes, kontakRes, opdRes] = await Promise.all([
				getVerificationDetail(id),
				getReporterContact(id),
				getActiveDepartments()
			])

			if (!detailRes.success) {
				setLoadError(detailRes.error || 'Gagal memuat detail pengaduan')
				setLoading(false)
				return
			}

			const detailData = detailRes.data
			setDetail(detailData)
			setPrioritas(mapDbPriorityToUi(detailData.prioritas))

			if (kontakRes.success) {
				setKontak(kontakRes.data)
			}

			if (opdRes.success) {
				setDepartments(opdRes.data)
				setDepartmentId(
					detailData.opdId ?? (opdRes.data.length > 0 ? opdRes.data[0].id : '')
				)
			}
		} catch {
			setLoadError('Terjadi kesalahan jaringan saat memuat data')
		} finally {
			setLoading(false)
		}
	}, [id])

	useEffect(() => {
		void loadData()
	}, [loadData])

	const isFinalized =
		detail?.status === 'SELESAI' || detail?.status === 'DITOLAK'

	const handleApprove = async () => {
		if (!departmentId) {
			setFeedback({
				tone: 'destructive',
				message: 'Pilih Instansi / OPD tujuan disposisi terlebih dahulu.'
			})
			return
		}
		if (catatan.trim().length < 5) {
			setFeedback({
				tone: 'destructive',
				message: 'Tanggapan & instruksi ke OPD minimal 5 karakter.'
			})
			return
		}

		setSubmitting(true)
		setFeedback(null)
		try {
			const res = await dispatchComplaint(id, {
				departmentId,
				priority: prioritas,
				note: catatan.trim()
			})
			if (!res.success) {
				setFeedback({
					tone: 'destructive',
					message: res.error || 'Gagal memproses disposisi pengaduan.'
				})
				return
			}

			setCatatan('')
			setFeedback({
				tone: 'success',
				message: `Laporan ${id} berhasil diverifikasi dan didisposisikan ke ${res.data.departmentName ?? 'OPD'} dengan prioritas ${prioritas}.`
			})
			await loadData()
		} catch {
			setFeedback({
				tone: 'destructive',
				message: 'Gagal menghubungi server saat mengirim disposisi.'
			})
		} finally {
			setSubmitting(false)
		}
	}

	const handleClarification = async () => {
		if (catatan.trim().length < 5) {
			setFeedback({
				tone: 'destructive',
				message: 'Isi catatan permintaan klarifikasi minimal 5 karakter.'
			})
			return
		}

		setSubmitting(true)
		setFeedback(null)
		try {
			const res = await clarifyComplaint(id, { note: catatan.trim() })
			if (!res.success) {
				setFeedback({
					tone: 'destructive',
					message: res.error || 'Gagal mengirim permintaan klarifikasi.'
				})
				return
			}

			setCatatan('')
			setFeedback({
				tone: 'info',
				message: `Permintaan klarifikasi untuk tiket ${id} berhasil dicatat dan dikirim.`
			})
			await loadData()
		} catch {
			setFeedback({
				tone: 'destructive',
				message: 'Gagal menghubungi server saat mengirim klarifikasi.'
			})
		} finally {
			setSubmitting(false)
		}
	}

	const handleReject = async () => {
		if (catatan.trim().length < 5) {
			setFeedback({
				tone: 'destructive',
				message: 'Catatan penolakan untuk pelapor minimal 5 karakter.'
			})
			return
		}

		setSubmitting(true)
		setFeedback(null)
		try {
			const res = await rejectComplaint(id, {
				reason: alasanTolak,
				description: catatan.trim()
			})
			if (!res.success) {
				setFeedback({
					tone: 'destructive',
					message: res.error || 'Gagal menolak pengaduan.'
				})
				return
			}

			setCatatan('')
			setFeedback({
				tone: 'destructive',
				message: `Laporan ${id} ditolak dengan alasan: "${alasanTolak}".`
			})
			await loadData()
		} catch {
			setFeedback({
				tone: 'destructive',
				message: 'Gagal menghubungi server saat menolak laporan.'
			})
		} finally {
			setSubmitting(false)
		}
	}

	const displayStatus = detail ? mapStatusLabel(detail.status) : 'Diterima'
	const statusVariant =
		detail?.status === 'DITOLAK'
			? 'destructive'
			: detail?.status === 'SELESAI'
				? 'success'
				: detail?.status === 'DIPROSES'
					? 'indigo'
					: 'amber'

	if (loadError) {
		return (
			<div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-8 lg:px-20">
				<Link
					href="/petugas?tab=verifikasi"
					className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
				>
					<ArrowLeft className="size-3.5" aria-hidden="true" />
					Kembali ke Antrean Verifikasi
				</Link>
				<div className="mt-6 rounded-2xl border border-border bg-card p-8 text-center">
					<p className="text-sm font-semibold text-destructive">{loadError}</p>
				</div>
			</div>
		)
	}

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
						<Badge variant="tint">
							Akses Terbatas Petugas (OPD / Admin)
						</Badge>
					</div>

					<h1 className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
						{loading
							? 'Memuat detail pengaduan...'
							: detail?.judul || `Pengaduan ${id}`}
					</h1>
					{detail?.opd && (
						<p className="mt-1 text-xs font-medium text-muted-foreground">
							OPD Tujuan: {detail.opd}
						</p>
					)}
				</div>

				<Badge variant="secondary" className="shrink-0">
					Target SLA Respon: Maks. {detail?.sla.responsHari ?? 2} Hari Kerja
				</Badge>
			</div>

			{feedback && (
				<output
					className={`mt-5 flex w-full items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold ${
						feedback.tone === 'destructive'
							? 'border-border bg-secondary text-foreground dark:bg-slate-800 dark:text-slate-100'
							: 'border-blue-200 bg-gov-tint-blue text-gov-tint-blue-fg dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200'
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
								Kategori: {detail?.kategori || '-'}
							</span>
						</div>

						<p className="mt-4 text-sm leading-relaxed text-muted-foreground">
							{detail?.deskripsi ||
								'Belum ada uraian laporan yang dimuat untuk nomor tiket ini.'}
						</p>

						<dl className="mt-6 grid gap-4 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-3">
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									TANGGAL KEJADIAN
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{detail?.tanggalKejadian
										? formatShortMonthDate(detail.tanggalKejadian)
										: '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									KECAMATAN / DESA
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{detail
										? `${detail.kecamatan}${detail.desa ? ` / ${detail.desa}` : ''}`
										: '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									ALAMAT LOKASI
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{detail?.alamat || '-'}
								</dd>
							</div>
						</dl>

						{/* Foto Bukti */}
						<div className="mt-6">
							<p className="text-xs font-semibold text-foreground">
								Lampiran Foto Bukti ({detail?.lampiran.length ?? 0} berkas)
							</p>
							{detail && detail.lampiran.length > 0 ? (
								<div className="mt-3 grid gap-3 sm:grid-cols-3">
									{detail.lampiran.map((url, idx) => (
										<a
											key={url}
											href={url}
											target="_blank"
											rel="noreferrer"
											className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/40 p-2 text-center text-xs font-medium text-primary hover:underline"
										>
											Lampiran Bukti #{idx + 1}
										</a>
									))}
								</div>
							) : (
								<p className="mt-2 text-xs text-muted-foreground">
									Tidak ada foto lampiran yang diunggah pelapor.
								</p>
							)}
						</div>
					</section>

					{/* Data Pelapor */}
					<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h2 className="text-base font-bold text-foreground">
								Data Pelapor (Akses Terbatas Petugas)
							</h2>
							<Badge variant="outline" className="gap-1">
								<ShieldCheck className="size-3" aria-hidden="true" />
								Verified Account
							</Badge>
						</div>

						<dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									NAMA PELAPOR
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{kontak?.nama ?? '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									NO. PONSEL / WHATSAPP
								</dt>
								<dd className="mt-1 text-sm font-semibold text-foreground">
									{kontak?.nomorPonsel ?? '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									EMAIL KONTAK
								</dt>
								<dd className="mt-1 truncate text-sm font-semibold text-foreground">
									{kontak?.email ?? '-'}
								</dd>
							</div>
							<div>
								<dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
									NIK (TERMASKING)
								</dt>
								<dd className="mt-1 font-mono text-sm font-semibold text-foreground">
									{kontak?.nikMasked ?? '-'}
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
							<span className="text-xs font-semibold text-primary">
								{(detail?.riwayat.length ?? 0) + 1} Catatan Tersimpan
							</span>
						</div>

						<ol className="mt-5 space-y-4">
							<li className="flex items-start gap-3">
								<span className="mt-1 size-2.5 shrink-0 rounded-full bg-gov-navy dark:bg-primary" />
								<div>
									<p className="text-xs font-bold text-foreground">
										Laporan Diterima (
										{detail?.tanggalMasuk
											? formatDateTimeId(detail.tanggalMasuk)
											: '-'}
										)
									</p>
									<p className="mt-0.5 text-xs text-muted-foreground">
										Sistem LaporCepat · Tiket pengaduan masuk ke antrean
										verifikasi.
									</p>
								</div>
							</li>

							{detail?.riwayat.map((item) => (
								<li key={item.id} className="flex items-start gap-3">
									<span className="mt-1 size-2.5 shrink-0 rounded-full bg-primary" />
									<div>
										<p className="text-xs font-bold text-foreground">
											{item.jenisAktivitas} ({formatDateTimeId(item.waktu)})
										</p>
										<p className="mt-0.5 text-xs text-muted-foreground">
											{item.aktor} ({item.aktorRole}) · {item.catatan}
										</p>
									</div>
								</li>
							))}

							{detail?.penolakan && (
								<li className="flex items-start gap-3">
									<span className="mt-1 size-2.5 shrink-0 rounded-full bg-destructive" />
									<div>
										<p className="text-xs font-bold text-destructive">
											Penolakan Aktif: {detail.penolakan.alasan}
										</p>
										<p className="mt-0.5 text-xs text-muted-foreground">
											{detail.penolakan.verifikator} ·{' '}
											{detail.penolakan.deskripsi}
										</p>
									</div>
								</li>
							)}
						</ol>
					</section>
				</div>

				{/* Right Column: Decision Panel */}
				<aside className="rounded-2xl border border-border bg-card p-6 shadow-xs">
					<h2 className="text-base font-bold text-foreground">
						Keputusan Verifikasi &amp; Disposisi OPD
					</h2>

					{isFinalized && (
						<div className="mt-4 rounded-xl border border-border bg-muted/50 p-3 text-xs font-medium text-muted-foreground">
							Pengaduan ini sudah berstatus <strong>{displayStatus}</strong>{' '}
							sehingga tidak dapat didisposisikan, diklarifikasi, atau ditolak
							lagi.
						</div>
					)}

					{/* Mode Toggle */}
					<div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
									? 'border-gov-navy bg-gov-navy text-white dark:border-primary dark:bg-primary'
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
									items={departments.map((dept) => ({
										value: dept.id,
										label: `${dept.name} Kab. Bandung`
									}))}
									value={departmentId}
									onValueChange={(val) => {
										if (val) setDepartmentId(val)
									}}
									disabled={isFinalized || submitting}
								>
									<SelectTrigger
										id="opd-disposisi"
										className="h-10 w-full bg-background"
									>
										<SelectValue placeholder="Pilih perangkat daerah..." />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{departments.map((dept) => (
												<SelectItem key={dept.id} value={dept.id}>
													{dept.name} Kab. Bandung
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
								<div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
									{VERIFIKASI_PRIORITY_UI.map((p) => {
										const active = prioritas === p
										return (
											<button
												key={p}
												type="button"
												disabled={isFinalized || submitting}
												onClick={() => setPrioritas(p)}
												aria-pressed={active}
												className={`rounded-lg border py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
													active
														? p === 'Darurat'
															? 'border-gov-navy bg-gov-navy text-white dark:border-primary dark:bg-primary'
															: 'border-primary bg-gov-tint-blue text-gov-tint-blue-fg dark:bg-blue-950/60 dark:text-blue-200'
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
									<strong>
										Maks. {detail?.sla.responsHari ?? 2} Hari Respons Awal
									</strong>
									. Disposisi akan mengubah status laporan menjadi{' '}
									<strong>Diproses</strong>.
								</p>
							</div>

							<Field>
								<FieldLabel htmlFor="catatan-valid">
									Tanggapan Resmi &amp; Instruksi ke OPD / Klarifikasi *
								</FieldLabel>
								<Textarea
									id="catatan-valid"
									rows={4}
									disabled={isFinalized || submitting}
									value={catatan}
									onChange={(e) => setCatatan(e.target.value)}
									placeholder="Catatan disposisi untuk OPD atau permintaan klarifikasi untuk pelapor..."
									className="bg-background"
								/>
							</Field>

							<div className="space-y-2.5 pt-1">
								<Button
									type="button"
									size="lg"
									className="w-full"
									disabled={isFinalized || submitting}
									onClick={() => void handleApprove()}
								>
									{submitting
										? 'Menyimpan...'
										: 'Simpan Keputusan & Disposisi ke OPD'}
								</Button>
								<Button
									type="button"
									variant="outline"
									className="w-full"
									disabled={isFinalized || submitting}
									onClick={() => void handleClarification()}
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
									disabled={isFinalized || submitting}
								>
									<SelectTrigger
										id="alasan-tolak"
										className="h-10 w-full bg-background"
									>
										<SelectValue placeholder="Pilih alasan penolakan..." />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{ALASAN_PENOLAKAN_OPTIONS.map((o) => (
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
									disabled={isFinalized || submitting}
									value={catatan}
									onChange={(e) => setCatatan(e.target.value)}
									placeholder="Jelaskan alasan penolakan dan saran tindak lanjut bagi warga..."
									className="bg-background"
								/>
							</Field>

							<Button
								type="button"
								variant="navy"
								size="lg"
								className="w-full"
								disabled={isFinalized || submitting}
								onClick={() => void handleReject()}
							>
								{submitting ? 'Memproses...' : 'Tolak Pengaduan'}
							</Button>
						</div>
					)}
				</aside>
			</div>
		</div>
	)
}
