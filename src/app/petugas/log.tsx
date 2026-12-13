'use client'

import { Download, RotateCcw, Search } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import type {
	ComplaintLogFilterOptions,
	ComplaintLogsResult,
	LogUiStatus,
	TLogStatusFilter
} from '@/schemas/log.schema'
import { getComplaintLogs, getComplaintLogsForExport } from '@/server/log'

const DEFAULT_STATUS_OPTIONS: LogUiStatus[] = [
	'Diterima',
	'Diproses',
	'Selesai',
	'Ditolak'
]

const ITEMS_PER_PAGE = 10
const SEARCH_DEBOUNCE_MS = 300

function statusBadgeVariant(status: LogUiStatus) {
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

function formatTanggal(iso: string): string {
	return new Date(iso).toLocaleDateString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'Asia/Jakarta'
	})
}

function buildPageList(
	currentPage: number,
	totalPages: number
): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, i) => i + 1)
	}

	const pages: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1]
	const left = Math.max(2, currentPage - 1)
	const right = Math.min(totalPages - 1, currentPage + 1)

	if (left > 2) pages.push('ellipsis-left')
	for (let p = left; p <= right; p += 1) {
		pages.push(p)
	}
	if (right < totalPages - 1) pages.push('ellipsis-right')
	pages.push(totalPages)

	return pages
}

export default function Log() {
	const [searchInput, setSearchInput] = useState('')
	const [debouncedSearch, setDebouncedSearch] = useState('')
	const [selectedItem, setSelectedItem] = useState<{
		status: TLogStatusFilter
		kategori: string
		kecamatan: string
	}>({
		status: 'Semua Status',
		kategori: 'Semua Kategori',
		kecamatan: 'Semua Kecamatan'
	})
	const [page, setPage] = useState(1)

	const [data, setData] = useState<ComplaintLogsResult | null>(null)
	const [filterOptions, setFilterOptions] = useState<ComplaintLogFilterOptions>(
		{
			districts: [],
			categories: [],
			statuses: DEFAULT_STATUS_OPTIONS
		}
	)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState<string | null>(null)
	const [exporting, setExporting] = useState(false)
	const [exportError, setExportError] = useState<string | null>(null)
	const requestIdRef = useRef(0)

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearch(searchInput.trim())
		}, SEARCH_DEBOUNCE_MS)

		return () => clearTimeout(timer)
	}, [searchInput])

	const loadLogs = useCallback(async () => {
		const requestId = ++requestIdRef.current
		setLoading(true)
		setError(null)

		const res = await getComplaintLogs({
			search: debouncedSearch || undefined,
			status:
				selectedItem.status === 'Semua Status'
					? undefined
					: selectedItem.status,
			category:
				selectedItem.kategori === 'Semua Kategori'
					? undefined
					: selectedItem.kategori,
			districtName:
				selectedItem.kecamatan === 'Semua Kecamatan'
					? undefined
					: selectedItem.kecamatan,
			page,
			pageSize: ITEMS_PER_PAGE
		})

		if (requestId !== requestIdRef.current) return

		if (res.success) {
			setData(res.data)
			setFilterOptions(res.data.filterOptions)
			if (res.data.pagination.page !== page) {
				setPage(res.data.pagination.page)
			}
		} else {
			setError(res.error)
		}
		setLoading(false)
	}, [debouncedSearch, selectedItem, page])

	useEffect(() => {
		void loadLogs()
		return () => {
			requestIdRef.current += 1
		}
	}, [loadLogs])

	const statusOptions = useMemo(
		() => ['Semua Status', ...filterOptions.statuses],
		[filterOptions.statuses]
	)
	const kategoriOptions = useMemo(
		() => ['Semua Kategori', ...filterOptions.categories],
		[filterOptions.categories]
	)
	const kecamatanOptions = useMemo(
		() => ['Semua Kecamatan', ...filterOptions.districts.map((d) => d.name)],
		[filterOptions.districts]
	)

	const items = data?.items ?? []
	const pagination = data?.pagination ?? {
		page: 1,
		pageSize: ITEMS_PER_PAGE,
		totalItems: 0,
		totalPages: 1,
		hasNextPage: false,
		hasPreviousPage: false
	}
	const startIndex =
		pagination.totalItems === 0
			? 0
			: (pagination.page - 1) * pagination.pageSize + 1
	const endIndex = Math.min(
		pagination.page * pagination.pageSize,
		pagination.totalItems
	)
	const pageList = useMemo(
		() => buildPageList(pagination.page, pagination.totalPages),
		[pagination.page, pagination.totalPages]
	)

	const hasActiveFilter =
		searchInput.trim().length > 0 ||
		selectedItem.status !== 'Semua Status' ||
		selectedItem.kategori !== 'Semua Kategori' ||
		selectedItem.kecamatan !== 'Semua Kecamatan'

	const resetFilters = () => {
		setSearchInput('')
		setDebouncedSearch('')
		setSelectedItem({
			status: 'Semua Status',
			kategori: 'Semua Kategori',
			kecamatan: 'Semua Kecamatan'
		})
		setPage(1)
	}

	const exportCsv = async () => {
		setExporting(true)
		setExportError(null)

		const res = await getComplaintLogsForExport({
			search: debouncedSearch || undefined,
			status:
				selectedItem.status === 'Semua Status'
					? undefined
					: selectedItem.status,
			category:
				selectedItem.kategori === 'Semua Kategori'
					? undefined
					: selectedItem.kategori,
			districtName:
				selectedItem.kecamatan === 'Semua Kecamatan'
					? undefined
					: selectedItem.kecamatan
		})

		setExporting(false)

		if (!res.success) {
			setExportError(res.error)
			return
		}

		const blob = new Blob([res.data.csv], { type: 'text/csv;charset=utf-8;' })
		const url = URL.createObjectURL(blob)
		const a = document.createElement('a')
		a.href = url
		a.download = res.data.fileName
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
							Total Arsip: {data ? `${data.totalArchive} Tiket` : 'Memuat...'}
						</Badge>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={exporting || loading || pagination.totalItems === 0}
							onClick={() => void exportCsv()}
						>
							<Download className="size-3.5" aria-hidden="true" />
							{exporting ? 'Menyiapkan CSV...' : 'Unduh Log Audit (.CSV)'}
						</Button>
					</div>
				</div>
			</div>

			{exportError && (
				<div
					role="alert"
					className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3 text-xs shadow-xs"
				>
					<p className="font-medium text-foreground">
						Gagal mengunduh CSV: {exportError}
					</p>
					<button
						type="button"
						onClick={() => setExportError(null)}
						className="font-semibold text-primary hover:underline"
					>
						Tutup
					</button>
				</div>
			)}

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
								value={searchInput}
								onChange={(e) => {
									setSearchInput(e.target.value)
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
									status: (val ?? 'Semua Status') as TLogStatusFilter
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
							{loading ? 'Memuat...' : `${pagination.totalItems} entri log`}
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

				{error ? (
					<div
						role="alert"
						className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center"
					>
						<div>
							<p className="text-sm font-bold text-foreground">
								Gagal memuat log pengaduan
							</p>
							<p className="mt-1 text-xs text-muted-foreground">{error}</p>
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => void loadLogs()}
						>
							<RotateCcw className="size-3.5" aria-hidden="true" />
							Coba Lagi
						</Button>
					</div>
				) : loading ? (
					<div className="space-y-3 p-6" aria-busy="true" aria-live="polite">
						{['row-1', 'row-2', 'row-3', 'row-4', 'row-5'].map((key) => (
							<div
								key={key}
								className="h-12 animate-pulse rounded-lg bg-muted/60"
							/>
						))}
					</div>
				) : (
					<>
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
								{items.map((pengaduan) => (
									<TableRow key={pengaduan.id}>
										<TableCell data-label="ID Tiket" className="align-top">
											<p className="font-mono text-xs font-bold text-foreground">
												{pengaduan.tiket}
											</p>
											<p className="mt-0.5 text-[11px] text-muted-foreground">
												{formatTanggal(pengaduan.createdAt)}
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
												href={`/petugas/verifikasi/${pengaduan.id}`}
												className="text-xs font-semibold text-primary hover:underline"
											>
												Detail →
											</Link>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>

						{items.length === 0 && (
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
									{pagination.totalItems === 0
										? 0
										: `${startIndex}–${endIndex}`}
								</span>{' '}
								dari {pagination.totalItems} entri audit pengaduan
							</p>

							<div className="flex items-center gap-1.5">
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={!pagination.hasPreviousPage}
									onClick={() => setPage((p) => Math.max(1, p - 1))}
								>
									← Sebelumnya
								</Button>
								{pageList.map((entry) =>
									typeof entry === 'number' ? (
										<button
											key={entry}
											type="button"
											onClick={() => setPage(entry)}
											aria-current={
												pagination.page === entry ? 'page' : undefined
											}
											className={`flex size-8 items-center justify-center rounded-md border text-xs font-semibold transition-colors ${
												pagination.page === entry
													? 'border-primary bg-primary text-primary-foreground'
													: 'border-border bg-card text-foreground hover:bg-muted'
											}`}
										>
											{entry}
										</button>
									) : (
										<span
											key={entry}
											className="px-1 text-muted-foreground"
											aria-hidden="true"
										>
											…
										</span>
									)
								)}
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={!pagination.hasNextPage}
									onClick={() =>
										setPage((p) => Math.min(pagination.totalPages, p + 1))
									}
								>
									Berikutnya →
								</Button>
							</div>
						</div>
					</>
				)}
			</div>
		</div>
	)
}
