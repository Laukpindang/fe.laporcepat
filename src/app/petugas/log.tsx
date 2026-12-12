'use client'

import { Download, RotateCcw, Search } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
	DUMMY_PENGADUAN,
	formatTanggal,
	KATEGORI_OPTIONS,
	KECAMATAN_OPTIONS,
	STATUS_OPTIONS,
	type StatusPengaduan
} from '@/app/petugas/logDummy'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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

const statusOptions = ['Semua Status', ...STATUS_OPTIONS]
const kategoriOptions = ['Semua Kategori', ...KATEGORI_OPTIONS]
const kecamatanOptions = ['Semua Kecamatan', ...KECAMATAN_OPTIONS]

function statusBadgeVariant(status: StatusPengaduan) {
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

export default function Log() {
	const [search, setSearch] = useState('')
	const [selectedItem, setSelectedItem] = useState({
		status: 'Semua Status',
		kategori: 'Semua Kategori',
		kecamatan: 'Semua Kecamatan'
	})
	const [page, setPage] = useState(1)
	const itemsPerPage = 10

	const filteredPengaduan = useMemo(() => {
		const q = search.trim().toLowerCase()
		return DUMMY_PENGADUAN.filter((pengaduan) => {
			const statusMatch =
				selectedItem.status === 'Semua Status' ||
				pengaduan.status === selectedItem.status
			const kategoriMatch =
				selectedItem.kategori === 'Semua Kategori' ||
				pengaduan.kategori === selectedItem.kategori
			const kecamatanMatch =
				selectedItem.kecamatan === 'Semua Kecamatan' ||
				pengaduan.kecamatan === selectedItem.kecamatan
			const searchMatch =
				!q ||
				pengaduan.tiket.toLowerCase().includes(q) ||
				pengaduan.judul.toLowerCase().includes(q) ||
				pengaduan.pelapor.toLowerCase().includes(q) ||
				pengaduan.kecamatan.toLowerCase().includes(q) ||
				(pengaduan.opd ?? '').toLowerCase().includes(q)

			return statusMatch && kategoriMatch && kecamatanMatch && searchMatch
		})
	}, [search, selectedItem])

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
		selectedItem.kategori !== 'Semua Kategori' ||
		selectedItem.kecamatan !== 'Semua Kecamatan'

	const resetFilters = () => {
		setSearch('')
		setSelectedItem({
			status: 'Semua Status',
			kategori: 'Semua Kategori',
			kecamatan: 'Semua Kecamatan'
		})
		setPage(1)
	}

	const exportCsv = () => {
		const header = [
			'Tiket',
			'Judul',
			'Kategori',
			'Kecamatan',
			'Pelapor',
			'OPD',
			'Tanggal',
			'Status'
		]
		const rows = filteredPengaduan.map((p) => [
			p.tiket,
			`"${p.judul.replaceAll('"', '""')}"`,
			`"${p.kategori}"`,
			`"${p.kecamatan}"`,
			`"${p.pelapor}"`,
			`"${p.opd ?? '-'}"`,
			p.tanggal,
			p.status
		])
		const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
		const url = URL.createObjectURL(blob)
		const a = document.createElement('a')
		a.href = url
		a.download = 'log-audit-pengaduan.csv'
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
						Log &amp; Arsip Pengaduan
					</span>
				</nav>

				<div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
							Log Pengaduan &amp; Riwayat Audit Lintas Status
						</h1>
						<p className="mt-1.5 text-sm text-muted-foreground">
							Telusuri seluruh tiket masuk, status verifikasi, penolakan
							(Ditolak), serta penyelesaian OPD di 31 kecamatan.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<Badge variant="outline">
							Total Arsip: {DUMMY_PENGADUAN.length} Tiket
						</Badge>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={exportCsv}
						>
							<Download className="size-3.5" aria-hidden="true" />
							Unduh Log Audit (.CSV)
						</Button>
					</div>
				</div>
			</div>

			{/* Filter & Table Card */}
			<div
				id="log-pengaduan-table"
				className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
			>
				<div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
					<div className="flex flex-wrap items-center gap-3">
						<div className="relative w-full sm:w-60">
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
								placeholder="Cari ID, pelapor, kata kunci..."
								className="h-9 bg-background pl-9"
								aria-label="Cari log pengaduan"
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
							<SelectTrigger className="h-9 w-full bg-background sm:w-40">
								<SelectValue placeholder="Status" />
							</SelectTrigger>
							<SelectContent>
								{statusOptions.map((item) => (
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
							<SelectTrigger className="h-9 w-full bg-background sm:w-44">
								<SelectValue placeholder="Kategori" />
							</SelectTrigger>
							<SelectContent>
								{kategoriOptions.map((item) => (
									<SelectItem key={item} value={item}>
										{item}
									</SelectItem>
								))}
							</SelectContent>
						</Select>

						<Select
							value={selectedItem.kecamatan}
							onValueChange={(val) => {
								setSelectedItem((prev) => ({
									...prev,
									kecamatan: val ?? 'Semua Kecamatan'
								}))
								setPage(1)
							}}
						>
							<SelectTrigger className="h-9 w-full bg-background sm:w-44">
								<SelectValue placeholder="Kecamatan" />
							</SelectTrigger>
							<SelectContent>
								{kecamatanOptions.map((item) => (
									<SelectItem key={item} value={item}>
										{item}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<div className="flex items-center gap-3 text-xs">
						<span className="text-muted-foreground">
							{filteredPengaduan.length} entri log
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

				<Table responsive ariaLabel="Log audit pengaduan">
					<TableHeader>
						<TableRow>
							<TableHead>ID &amp; Waktu Masuk</TableHead>
							<TableHead>Pengaduan, Kategori &amp; Kecamatan</TableHead>
							<TableHead>Pelapor</TableHead>
							<TableHead>OPD Disposisi</TableHead>
							<TableHead>Status Akhir</TableHead>
							<TableHead className="text-right">Log Audit</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{activePageDatas.map((pengaduan) => (
							<TableRow key={pengaduan.tiket}>
								<TableCell data-label="ID Tiket" className="align-top">
									<p className="font-mono text-xs font-bold text-foreground">
										{pengaduan.tiket}
									</p>
									<p className="mt-0.5 text-[11px] text-muted-foreground">
										{formatTanggal(pengaduan.tanggal)}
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
										{pengaduan.kategori} · Kec. {pengaduan.kecamatan}
									</p>
								</TableCell>
								<TableCell
									data-label="Pelapor"
									className="text-xs text-foreground"
								>
									{pengaduan.pelapor}
								</TableCell>
								<TableCell
									data-label="OPD Disposisi"
									className="text-xs font-medium text-muted-foreground"
								>
									{pengaduan.opd ?? 'Menunggu Disposisi'}
								</TableCell>
								<TableCell data-label="Status Akhir">
									<Badge variant={statusBadgeVariant(pengaduan.status)}>
										{pengaduan.status}
									</Badge>
								</TableCell>
								<TableCell data-label="Log Audit" className="sm:text-right">
									<Link
										href={`/petugas/verifikasi/${pengaduan.tiket}`}
										className="text-xs font-semibold text-primary hover:underline"
									>
										Detail →
									</Link>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>

				{filteredPengaduan.length === 0 && (
					<div className="border-t border-border px-6 py-12 text-center">
						<p className="text-sm font-semibold text-foreground">
							Tidak ada entri log pengaduan yang sesuai
						</p>
						<p className="mt-1 text-xs text-muted-foreground">
							Coba ubah filter atau kata kunci pencarian.
						</p>
					</div>
				)}

				<div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
					<p>
						Menampilkan{' '}
						<span className="font-semibold text-foreground">
							{filteredPengaduan.length === 0 ? 0 : startIndex + 1}–{endIndex}
						</span>{' '}
						dari {filteredPengaduan.length} entri audit pengaduan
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
