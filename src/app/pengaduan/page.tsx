'use client'

import { Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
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
import { DUMMY_PENGADUAN, type Status_pengaduan } from '@/const/pengaduan'

const FILTER_TABS = [
	'Semua',
	'Diterima',
	'Diverifikasi',
	'Diproses',
	'Selesai',
	'Ditolak'
] as const

function statusBadgeVariant(status: Status_pengaduan) {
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
	if (sisaSla.startsWith('1 ') || sisaSla.startsWith('2 ')) {
		return 'font-semibold text-foreground'
	}
	return 'font-medium text-muted-foreground'
}

export default function Pengaduan() {
	const [status, setStatus] = useState<string>('Semua')
	const [cari, setCari] = useState('')

	const hitung = useMemo(() => {
		return DUMMY_PENGADUAN.reduce(
			(acc: Record<string, number>, item) => {
				acc[item.status] = (acc[item.status] || 0) + 1
				return acc
			},
			{ Semua: DUMMY_PENGADUAN.length }
		)
	}, [])

	const tampil = useMemo(() => {
		const q = cari.trim().toLowerCase()
		return DUMMY_PENGADUAN.filter(
			(p) =>
				(status === 'Semua' || p.status === status) &&
				(!q ||
					`${p.judul} ${p.id} ${p.kategori} ${p.kecamatan} ${p.opd}`
						.toLowerCase()
						.includes(q))
		)
	}, [status, cari])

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
			nilai: hitung.Selesai || 0,
			sublabel: '100% sesuai batas SLA',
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
				{tampil.length === 0 ? (
					<div className="px-6 py-16 text-center">
						<p className="text-base font-semibold text-foreground">
							Tidak ada pengaduan ditemukan
						</p>
						<p className="mt-1.5 text-sm text-muted-foreground">
							Coba ubah filter status atau kata kunci pencarian.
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
											{p.anonim ? ' · Mode Anonim' : ''} · {p.tanggal}
										</p>
									</TableCell>
									<TableCell
										data-label="OPD & Kec."
										className="text-xs text-muted-foreground"
									>
										{p.opd} · Kec. {p.kecamatan}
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
