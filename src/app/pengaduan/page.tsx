'use client'

import { Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@/components/ui/table'
import { formatTanggal } from '@/lib/format-waktu'
import type {
	MyComplaintsResult,
	PengaduanUiStatus
} from '@/schemas/pengaduan.schema'
import { getMyComplaints } from '@/server/pengaduan'

const FILTER_TABS = [
	'Semua',
	'Diterima',
	'Diverifikasi',
	'Diproses',
	'Selesai',
	'Ditolak'
] as const

function statusBadgeVariant(status: PengaduanUiStatus) {
	switch (status) {
		case 'Diterima':
			return 'outline' as const
		case 'Diverifikasi':
			return 'tint' as const
		case 'Diproses':
			return 'secondary' as const
		case 'Selesai':
			return 'tint' as const
		case 'Ditolak':
			return 'navy' as const
	}
}

function slaTextStyle(sisaSla: string) {
	if (sisaSla === 'Tepat waktu') {
		return 'font-semibold text-primary'
	}
	if (sisaSla.startsWith('Terlambat')) {
		return 'font-semibold text-destructive'
	}
	if (sisaSla.startsWith('1 ') || sisaSla.startsWith('2 ')) {
		return 'font-semibold text-foreground'
	}
	return 'font-medium text-muted-foreground'
}

export default function Pengaduan() {
	const [status, setStatus] = useState<string>('Semua')
	const [cari, setCari] = useState('')
	const [data, setData] = useState<MyComplaintsResult | null>(null)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState('')

	useEffect(() => {
		let cancelled = false
		getMyComplaints().then((res) => {
			if (cancelled) return
			setLoading(false)
			if (res.success) {
				setData(res.data)
			} else {
				setError(res.error)
			}
		})
		return () => {
			cancelled = true
		}
	}, [])

	const items = data?.items ?? []
	const hitung: Record<string, number> = {
		Semua: data?.ringkasan.total ?? 0,
		...data?.ringkasan.perStatus
	}

	const tampil = useMemo(() => {
		const q = cari.trim().toLowerCase()
		return items.filter(
			(p) =>
				(status === 'Semua' || p.status === status) &&
				(!q ||
					`${p.judul} ${p.id} ${p.kategori} ${p.kecamatan} ${p.opd ?? ''}`
						.toLowerCase()
						.includes(q))
		)
	}, [items, status, cari])

	const persenTepatWaktu = data?.ringkasan.persenTepatWaktu ?? null

	const ringkasan = [
		{
			label: 'Total Pengaduan',
			nilai: hitung.Semua,
			sublabel: 'Seluruh tiket tercatat',
			valueClass: 'text-foreground'
		},
		{
			label: 'Sedang Diproses',
			nilai:
				(hitung.Diterima || 0) +
				(hitung.Diverifikasi || 0) +
				(hitung.Diproses || 0),
			sublabel: 'Diterima, Diverifikasi, Diproses',
			valueClass: 'text-foreground'
		},
		{
			label: 'Selesai Tepat Waktu',
			nilai: data?.ringkasan.selesaiTepatWaktu ?? 0,
			sublabel:
				persenTepatWaktu === null
					? 'Belum ada pengaduan selesai'
					: `${persenTepatWaktu}% sesuai batas SLA`,
			valueClass: 'text-primary'
		},
		{
			label: 'Ditolak / Diarsipkan',
			nilai: hitung.Ditolak || 0,
			sublabel: 'Lihat alasan verifikator',
			valueClass: 'text-muted-foreground'
		}
	]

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
				<span className="font-medium text-foreground">Pengaduan Saya</span>
			</nav>

			{/* Header */}
			<div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
						Pengaduan Saya
					</h1>
					<p className="mt-1.5 text-sm text-muted-foreground">
						Pantau status verifikasi, disposisi OPD, dan sisa SLA seluruh
						laporan Anda.
					</p>
				</div>
				<Link
					href="/pengaduan/baru"
					className={buttonVariants({ size: 'lg' })}
				>
					<Plus className="size-4" aria-hidden="true" />
					Buat Pengaduan Baru
				</Link>
			</div>

			{/* 4 Civic KPI Cards */}
			<div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{ringkasan.map((r) => (
					<div
						key={r.label}
						className="rounded-xl border border-border bg-card p-5 shadow-xs"
					>
						<p className={`text-2xl font-bold tracking-tight ${r.valueClass}`}>
							{r.nilai}
						</p>
						<p className="mt-1 text-sm font-semibold text-foreground">
							{r.label}
						</p>
						<p className="mt-0.5 text-xs text-muted-foreground">{r.sublabel}</p>
					</div>
				))}
			</div>

			{/* Filter Pills & Search */}
			<div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
				<div className="flex flex-wrap gap-2">
					{FILTER_TABS.map((s) => {
						const active = status === s
						return (
							<button
								key={s}
								type="button"
								onClick={() => setStatus(s)}
								aria-pressed={active}
								className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
									active
										? 'border-gov-navy bg-gov-navy text-white dark:border-primary dark:bg-primary'
										: 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
								}`}
							>
								{s} ({hitung[s] || 0})
							</button>
						)
					})}
				</div>

				<div className="relative w-full lg:w-80">
					<Search
						className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
						aria-hidden="true"
					/>
					<Input
						type="search"
						value={cari}
						onChange={(e) => setCari(e.target.value)}
						placeholder="Cari judul, nomor tiket, kecamatan..."
						className="h-10 bg-card pl-9"
						aria-label="Cari pengaduan saya"
					/>
				</div>
			</div>

			{/* Ticket Table Card */}
			<div className="mt-5 overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
				{loading ? (
					<div className="px-6 py-16 text-center text-sm text-muted-foreground">
						Memuat pengaduan Anda...
					</div>
				) : error ? (
					<div className="px-6 py-16 text-center">
						<p className="text-base font-semibold text-foreground">
							Gagal memuat pengaduan
						</p>
						<p role="alert" className="mt-1.5 text-sm text-muted-foreground">
							{error}
						</p>
						{error.startsWith('Unauthorized') && (
							<Link
								href="/login"
								className={buttonVariants({ className: 'mt-4' })}
							>
								Masuk ke Akun
							</Link>
						)}
					</div>
				) : tampil.length === 0 ? (
					<div className="px-6 py-16 text-center">
						<p className="text-base font-semibold text-foreground">
							Tidak ada pengaduan ditemukan
						</p>
						<p className="mt-1.5 text-sm text-muted-foreground">
							{items.length === 0
								? 'Anda belum pernah membuat pengaduan.'
								: 'Coba ubah filter status atau kata kunci pencarian.'}
						</p>
					</div>
				) : (
					<Table responsive ariaLabel="Daftar pengaduan saya">
						<TableHeader>
							<TableRow>
								<TableHead>Tiket &amp; Judul Pengaduan</TableHead>
								<TableHead>OPD &amp; Kecamatan</TableHead>
								<TableHead>Sisa SLA</TableHead>
								<TableHead className="text-right">Status &amp; Aksi</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{tampil.map((p) => (
								<TableRow key={p.id}>
									<TableCell
										data-label="Pengaduan"
										className="max-w-md whitespace-normal"
									>
										<Link
											href={`/pengaduan/${p.id}`}
											className="block font-semibold text-foreground hover:text-primary"
										>
											{p.judul}
										</Link>
										<p className="mt-0.5 text-xs text-muted-foreground">
											<span className="font-mono">{p.id}</span> · {p.kategori}
											{p.anonim ? ' · Mode Anonim' : ''} ·{' '}
											{formatTanggal(p.tanggalMasuk)}
										</p>
									</TableCell>
									<TableCell
										data-label="OPD & Kec."
										className="text-xs text-muted-foreground"
									>
										{p.opd ?? 'Belum didisposisi'} · Kec. {p.kecamatan}
									</TableCell>
									<TableCell
										data-label="Sisa SLA"
										className={`text-xs ${slaTextStyle(p.sisaSla)}`}
									>
										{p.sisaSla}
									</TableCell>
									<TableCell data-label="Status" className="sm:text-right">
										<div className="inline-flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
											<Badge variant={statusBadgeVariant(p.status)}>
												{p.status}
											</Badge>
											<Link
												href={`/pengaduan/${p.id}`}
												className="text-xs font-semibold text-primary hover:underline"
											>
												Detail →
											</Link>
										</div>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
			</div>
		</div>
	)
}
