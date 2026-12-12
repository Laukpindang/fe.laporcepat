'use client'

import { Download, RotateCcw, Search } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@/components/ui/table'
import {
	KATEGORI_PENGADUAN,
	type PengaduanKategori,
	SLA_STANDAR,
	STATUS_PENGADUAN,
	type Status_pengaduan
} from '@/const/pengaduan'
import { usePengaduan } from '@/hooks/usePengaduan'
import { countDays, formatShortMonthDate, getTodayLocalDate } from '@/lib/utils'

function statusBadgeVariant(status: Status_pengaduan) {
	switch (status) {
		case 'Diterima':
			return 'amber' as const
		case 'Diverifikasi':
			return 'info' as const
		case 'Diproses':
			return 'indigo' as const
		case 'Selesai':
			return 'success' as const
		case 'Ditolak':
			return 'destructive' as const
	}
}

function statusDisplayLabel(status: Status_pengaduan) {
	switch (status) {
		case 'Diterima':
			return 'Menunggu Verifikasi'
		case 'Diverifikasi':
			return 'Sudah Diverifikasi'
		case 'Diproses':
			return 'Sedang Diproses'
		case 'Selesai':
			return 'Sudah Selesai'
		case 'Ditolak':
			return 'Ditolak'
	}
}

export default function Verifikasi() {
	const itemsPerPage = 10
	const { pengaduanList: lists, loading, error } = usePengaduan('all')
	const [search, setSearch] = useState('')
	const [page, setPage] = useState(1)
	const [selectedItem, setSelectedItem] = useState({
		status: 'Semua Status',
		kategori: 'Semua Kategori'
	})

	const statusVerifikasi = [
		{
			label: 'Menunggu Verifikasi',
			count: lists.filter((p) => p.status === 'Diterima').length,
			pill: 'Prioritas Tinjau',
			pillVariant: 'secondary' as const,
			valueClass: 'text-foreground',
			sub: 'Antrean perlu validasi petugas'
		},
		{
			label: 'Sudah Diverifikasi',
			count: lists.filter((p) => p.status === 'Diverifikasi').length,
			pill: 'Terdisposisi OPD',
			pillVariant: 'tint' as const,
			valueClass: 'text-primary',
			sub: 'Menunggu penjadwalan tim teknis OPD'
		},
		{
			label: 'Sedang Diproses',
			count: lists.filter((p) => p.status === 'Diproses').length,
			pill: 'Lapangan Aktif',
			pillVariant: 'secondary' as const,
			valueClass: 'text-foreground',
			sub: 'Sedang ditangani OPD Kab. Bandung'
		},
		{
			label: 'Sudah Selesai',
			count: lists.filter((p) => p.status === 'Selesai').length,
			pill: 'Sesuai SLA',
			pillVariant: 'tint' as const,
			valueClass: 'text-primary',
			sub: 'Tuntas dengan dokumentasi resmi'
		}
	]

	const filteredPengaduan = useMemo(() => {
		const q = search.trim().toLowerCase()
		return lists.filter((p) => {
			const statusMatch =
				selectedItem.status === 'Semua Status' ||
				p.status === selectedItem.status
			const kategoriMatch =
				selectedItem.kategori === 'Semua Kategori' ||
				p.kategori === selectedItem.kategori
			const searchMatch =
				!q ||
				p.judul.toLowerCase().includes(q) ||
				p.id.toLowerCase().includes(q) ||
				p.kecamatan.toLowerCase().includes(q)
			return statusMatch && kategoriMatch && searchMatch
		})
	}, [lists, selectedItem, search])

	const totalPages = Math.max(
		1,
		Math.ceil(filteredPengaduan.length / itemsPerPage)
	)
	const safePage = Math.min(page, totalPages)
	const startIndex = (safePage - 1) * itemsPerPage
	const endIndex = Math.min(startIndex + itemsPerPage, filteredPengaduan.length)
	const activePageDatas = filteredPengaduan.slice(startIndex, endIndex)
	const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)

	const hasActiveFilter =
		search.trim().length > 0 ||
		selectedItem.status !== 'Semua Status' ||
		selectedItem.kategori !== 'Semua Kategori'

	const resetFilters = () => {
		setSearch('')
		setSelectedItem({ status: 'Semua Status', kategori: 'Semua Kategori' })
		setPage(1)
	}

	const exportCsv = () => {
		const header = ['ID', 'Judul', 'Kategori', 'Kecamatan', 'OPD', 'Masuk', 'Status']
		const rows = filteredPengaduan.map((p) => [
			p.id,
			`"${p.judul.replaceAll('"', '""')}"`,
			`"${p.kategori}"`,
			`"${p.kecamatan}"`,
			`"${p.opd || '-'}"`,
			p.tanggalMasuk,
			p.status
		])
		const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
		const url = URL.createObjectURL(blob)
		const a = document.createElement('a')
		a.href = url
		a.download = 'antrean-verifikasi.csv'
		a.click()
		URL.revokeObjectURL(url)
	}

	return (
		<div className="space-y-6">
			{/* Breadcrumb & Header */}
			<div>
				<nav
					aria-label="Breadcrumb"
					className="flex items-center gap-2 text-xs text-muted-foreground"
				>
					<span>Portal Petugas</span>
					<span aria-hidden="true">/</span>
					<span className="font-medium text-foreground">
						Antrean Verifikasi Pengaduan
					</span>
				</nav>

				<div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
							Antrean Verifikasi &amp; Disposisi Pengaduan
						</h1>
						<p className="mt-1.5 text-sm text-muted-foreground">
							Validasi kelengkapan bukti warga, tetapkan tingkat prioritas, dan
							teruskan ke OPD teknis terkait.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<Badge variant="tint">Shift Aktif · 24 Okt 2026</Badge>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={exportCsv}
						>
							<Download className="size-3.5" aria-hidden="true" />
							Ekspor Antrean (.CSV)
						</Button>
					</div>
				</div>
			</div>

			{/* 4 KPI Cards */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{statusVerifikasi.map((kpi) => (
					<div
						key={kpi.label}
						className="rounded-xl border border-border bg-card p-5 shadow-xs"
					>
						<div className="flex items-center justify-between gap-2">
							<p className="text-xs font-semibold text-muted-foreground">
								{kpi.label}
							</p>
							<Badge variant={kpi.pillVariant}>{kpi.pill}</Badge>
						</div>
						<p
							className={`mt-3 text-2xl font-bold tracking-tight ${kpi.valueClass}`}
						>
							{kpi.count}
						</p>
						<p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
					</div>
				))}
			</div>

			{/* Filter & Table Card */}
			<div
				id="tabel-verifikasi"
				className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
			>
				{/* Filter Toolbar */}
				<div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
					<div className="flex flex-wrap items-center gap-3">
						<div className="relative w-full sm:w-64">
							<Search
								className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
								aria-hidden="true"
							/>
							<Input
								type="search"
								value={search}
								onChange={(e) => {
									setSearch(e.target.value)
									setPage(1)
								}}
								placeholder="Cari ID tiket, judul, kecamatan..."
								className="h-9 bg-background pl-9"
								aria-label="Cari pengaduan di antrean verifikasi"
							/>
						</div>

						<Select
							value={selectedItem.status}
							onValueChange={(val) => {
								setSelectedItem((prev) => ({
									...prev,
									status: val ?? 'Semua Status'
								}))
								setPage(1)
							}}
						>
							<SelectTrigger className="h-9 w-full bg-background sm:w-44">
								<SelectValue placeholder="Filter status" />
							</SelectTrigger>
							<SelectContent>
								{STATUS_PENGADUAN.map((item) => (
									<SelectItem key={item} value={item}>
										{item}
									</SelectItem>
								))}
							</SelectContent>
						</Select>

						<Select
							value={selectedItem.kategori}
							onValueChange={(val) => {
								setSelectedItem((prev) => ({
									...prev,
									kategori: val ?? 'Semua Kategori'
								}))
								setPage(1)
							}}
						>
							<SelectTrigger className="h-9 w-full bg-background sm:w-48">
								<SelectValue placeholder="Filter kategori" />
							</SelectTrigger>
							<SelectContent>
								{KATEGORI_PENGADUAN.map((item) => (
									<SelectItem key={item} value={item}>
										{item}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<div className="flex items-center gap-3 text-xs">
						<span className="text-muted-foreground">
							{filteredPengaduan.length} pengaduan ditemukan
						</span>
						{hasActiveFilter && (
							<button
								type="button"
								onClick={resetFilters}
								className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
							>
								<RotateCcw className="size-3" aria-hidden="true" />
								Reset Filter
							</button>
						)}
					</div>
				</div>

				{/* Data Table */}
				<Table
					id="log-pengaduan-table"
					responsive
					ariaLabel="Antrean verifikasi pengaduan"
				>
					<TableHeader>
						<TableRow>
							<TableHead>ID Tiket &amp; Tanggal</TableHead>
							<TableHead>Ringkasan Pengaduan &amp; Lokasi</TableHead>
							<TableHead>Kategori</TableHead>
							<TableHead>Sisa SLA</TableHead>
							<TableHead>Status</TableHead>
							<TableHead className="text-right">Tindakan</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{activePageDatas.map((pengaduan) => {
							const formattedDate = formatShortMonthDate(pengaduan.tanggalMasuk)
							const batasRespon =
								SLA_STANDAR[pengaduan.kategori as PengaduanKategori]
									?.responsHari ?? 2
							const respondLimitCondition =
								pengaduan.status === 'Diterima' ||
								pengaduan.status === 'Ditolak' ||
								pengaduan.status === 'Selesai'
							const sisaSlaHari = !respondLimitCondition
								? batasRespon -
									countDays(pengaduan.tanggalMasuk, getTodayLocalDate())
								: 1001

							const slaClass =
								sisaSlaHari === 1001
									? 'text-muted-foreground'
									: sisaSlaHari < 0
										? 'font-semibold text-foreground'
										: sisaSlaHari <= 2
											? 'font-semibold text-primary'
											: 'text-foreground'

							const slaText =
								sisaSlaHari === 1001
									? pengaduan.status === 'Diterima'
										? 'Menunggu tinjau'
										: 'Selesai'
									: sisaSlaHari < 0
										? `Terlambat ${sisaSlaHari * -1} hari`
										: `${sisaSlaHari} hari lagi`

							return (
								<TableRow key={pengaduan.id}>
									<TableCell data-label="ID Tiket" className="align-top">
										<p className="font-mono text-xs font-bold text-foreground">
											{pengaduan.id}
										</p>
										<p className="mt-0.5 text-[11px] text-muted-foreground">
											Masuk: {formattedDate}
										</p>
									</TableCell>
									<TableCell
										data-label="Pengaduan"
										className="max-w-md whitespace-normal align-top"
									>
										<p className="font-semibold text-foreground">
											{pengaduan.judul}
										</p>
										<p className="mt-0.5 text-xs text-muted-foreground">
											Kec. {pengaduan.kecamatan} · {pengaduan.alamat}
										</p>
									</TableCell>
									<TableCell
										data-label="Kategori"
										className="text-xs font-medium text-muted-foreground"
									>
										{pengaduan.kategori}
									</TableCell>
									<TableCell
										data-label="Sisa SLA"
										className={`text-xs ${slaClass}`}
									>
										{slaText}
									</TableCell>
									<TableCell data-label="Status">
										<Badge variant={statusBadgeVariant(pengaduan.status)}>
											{statusDisplayLabel(pengaduan.status)}
										</Badge>
									</TableCell>
									<TableCell data-label="Tindakan" className="sm:text-right">
										<Link
											href={`/petugas/verifikasi/${pengaduan.id}`}
											className={buttonVariants({
												variant:
													pengaduan.status === 'Diterima'
														? 'default'
														: 'outline',
												size: 'sm'
											})}
										>
											{pengaduan.status === 'Diterima'
												? 'Verifikasi →'
												: 'Tinjau'}
										</Link>
									</TableCell>
								</TableRow>
							)
						})}
					</TableBody>
				</Table>

				{loading && (
					<div className="border-t border-border px-6 py-10 text-center text-xs font-semibold text-muted-foreground">
						Mengambil data antrean pengaduan...
					</div>
				)}
				{error && (
					<div className="border-t border-border px-6 py-10 text-center text-xs font-semibold text-destructive">
						Gagal mengambil data pengaduan.
					</div>
				)}
				{!loading && !error && filteredPengaduan.length === 0 && (
					<div className="border-t border-border px-6 py-12 text-center">
						<p className="text-sm font-semibold text-foreground">
							Tidak ada pengaduan yang sesuai filter
						</p>
						<p className="mt-1 text-xs text-muted-foreground">
							Ubah kata kunci pencarian atau reset filter status dan kategori.
						</p>
					</div>
				)}

				{/* Pagination Footer */}
				<div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
					<p>
						Menampilkan{' '}
						<span className="font-semibold text-foreground">
							{filteredPengaduan.length === 0 ? 0 : startIndex + 1}–{endIndex}
						</span>{' '}
						dari {filteredPengaduan.length} pengaduan ({itemsPerPage} baris per
						halaman)
					</p>

					<div className="flex items-center gap-1.5">
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={safePage <= 1}
							onClick={() => setPage((p) => Math.max(1, p - 1))}
						>
							← Sebelumnya
						</Button>
						{pageNumbers.map((num) => (
							<button
								key={num}
								type="button"
								onClick={() => setPage(num)}
								aria-current={safePage === num ? 'page' : undefined}
								className={`flex size-8 items-center justify-center rounded-md border text-xs font-semibold transition-colors ${
									safePage === num
										? 'border-primary bg-primary text-primary-foreground'
										: 'border-border bg-card text-foreground hover:bg-muted'
								}`}
							>
								{num}
							</button>
						))}
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={safePage >= totalPages}
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
						>
							Berikutnya →
						</Button>
					</div>
				</div>
			</div>
		</div>
	)
}
