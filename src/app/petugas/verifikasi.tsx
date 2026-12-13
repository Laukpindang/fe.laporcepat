'use client'

import { AlertTriangle, Download, RotateCcw, Search } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { getSlaRuleForCategory } from '@/lib/sla-metrics'
import { countDays, getTodayLocalDate } from '@/lib/utils'
import type {
	ComplaintLogFilterOptions,
	ComplaintLogItem,
	ComplaintLogsResult,
	LogUiStatus,
	TLogStatusFilter
} from '@/schemas/log.schema'
import type {
	OverdueComplaint,
	OverdueComplaintsResult
} from '@/schemas/sla.schema'
import { getComplaintLogs, getComplaintLogsForExport } from '@/server/log'
import { getOverdueComplaints } from '@/server/sla'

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

function statusDisplayLabel(status: LogUiStatus) {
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

function formatTanggal(iso: string): string {
	return new Date(iso).toLocaleDateString('id-ID', {
		day: '2-digit',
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

interface RowSlaDisplay {
	isOverdue: boolean
	text: string
	className: string
}

function computeRowSlaDisplay(
	pengaduan: ComplaintLogItem,
	overdueMap: ReadonlyMap<string, OverdueComplaint>,
	todayDate: string
): RowSlaDisplay {
	const liveOverdue = overdueMap.get(pengaduan.id)
	if (liveOverdue && liveOverdue.terlambatHari > 0) {
		return {
			isOverdue: true,
			text: `Terlambat +${liveOverdue.terlambatHari} hari`,
			className: 'font-semibold text-destructive'
		}
	}

	if (pengaduan.status === 'Selesai') {
		return {
			isOverdue: false,
			text: 'Selesai',
			className: 'text-muted-foreground'
		}
	}

	if (pengaduan.status === 'Ditolak') {
		return {
			isOverdue: false,
			text: 'Ditolak',
			className: 'text-muted-foreground'
		}
	}

	const rule = getSlaRuleForCategory(pengaduan.kategori)
	const thresholdDays =
		pengaduan.status === 'Diterima' ? rule.responsHari : rule.selesaiHari
	const elapsedDays = countDays(pengaduan.tanggal, todayDate)
	const remainingDays = thresholdDays - elapsedDays

	if (remainingDays < 0) {
		return {
			isOverdue: true,
			text: `Terlambat +${Math.abs(remainingDays)} hari`,
			className: 'font-semibold text-destructive'
		}
	}

	if (remainingDays === 0) {
		return {
			isOverdue: false,
			text: 'Batas hari ini',
			className: 'font-semibold text-primary'
		}
	}

	if (remainingDays <= 2) {
		return {
			isOverdue: false,
			text: `${remainingDays} hari lagi`,
			className: 'font-semibold text-primary'
		}
	}

	return {
		isOverdue: false,
		text: `${remainingDays} hari lagi`,
		className: 'text-foreground'
	}
}

export default function Verifikasi() {
	const [searchInput, setSearchInput] = useState('')
	const [debouncedSearch, setDebouncedSearch] = useState('')
	const [page, setPage] = useState(1)
	const [onlyOverdue, setOnlyOverdue] = useState(false)
	const [selectedItem, setSelectedItem] = useState<{
		status: TLogStatusFilter
		kategori: string
	}>({
		status: 'Semua Status',
		kategori: 'Semua Kategori'
	})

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
	const logsRequestIdRef = useRef(0)

	const [overdueData, setOverdueData] =
		useState<OverdueComplaintsResult | null>(null)
	const [slaLoading, setSlaLoading] = useState(true)
	const slaRequestIdRef = useRef(0)

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearch(searchInput.trim())
		}, SEARCH_DEBOUNCE_MS)

		return () => clearTimeout(timer)
	}, [searchInput])

	const loadSlaOverdue = useCallback(async () => {
		const requestId = ++slaRequestIdRef.current
		setSlaLoading(true)

		const res = await getOverdueComplaints({ limit: 100 })
		if (requestId !== slaRequestIdRef.current) return

		if (res.success) {
			setOverdueData(res.data)
		}
		setSlaLoading(false)
	}, [])

	useEffect(() => {
		void loadSlaOverdue()
		return () => {
			slaRequestIdRef.current += 1
		}
	}, [loadSlaOverdue])

	const overdueIds = useMemo(
		() => (overdueData?.items ?? []).map((item) => item.id),
		[overdueData]
	)

	const overdueMap = useMemo(
		() => new Map((overdueData?.items ?? []).map((item) => [item.id, item])),
		[overdueData]
	)

	const loadQueue = useCallback(async () => {
		const requestId = ++logsRequestIdRef.current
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
			ids: onlyOverdue ? overdueIds : undefined,
			page,
			pageSize: ITEMS_PER_PAGE
		})

		if (requestId !== logsRequestIdRef.current) return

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
	}, [debouncedSearch, selectedItem, onlyOverdue, overdueIds, page])

	useEffect(() => {
		void loadQueue()
		return () => {
			logsRequestIdRef.current += 1
		}
	}, [loadQueue])

	const todayDate = getTodayLocalDate()

	const statusOptions = useMemo(
		() => ['Semua Status', ...filterOptions.statuses],
		[filterOptions.statuses]
	)
	const kategoriOptions = useMemo(
		() => ['Semua Kategori', ...filterOptions.categories],
		[filterOptions.categories]
	)

	const statusCounts = data?.statusCounts ?? {
		Diterima: 0,
		Diverifikasi: 0,
		Diproses: 0,
		Selesai: 0,
		Ditolak: 0
	}

	const statusVerifikasi = [
		{
			label: 'Menunggu Verifikasi',
			count: statusCounts.Diterima,
			pill: 'Prioritas Tinjau',
			pillVariant: 'secondary' as const,
			valueClass: 'text-foreground',
			sub: 'Antrean perlu validasi petugas'
		},
		{
			label: 'Sudah Diverifikasi',
			count: statusCounts.Diverifikasi,
			pill: 'Terdisposisi OPD',
			pillVariant: 'tint' as const,
			valueClass: 'text-primary',
			sub: 'Menunggu penjadwalan tim teknis OPD'
		},
		{
			label: 'Sedang Diproses',
			count: statusCounts.Diproses,
			pill: 'Lapangan Aktif',
			pillVariant: 'secondary' as const,
			valueClass: 'text-foreground',
			sub: 'Sedang ditangani OPD Kab. Bandung'
		},
		{
			label: 'Sudah Selesai',
			count: statusCounts.Selesai,
			pill: 'Sesuai SLA',
			pillVariant: 'tint' as const,
			valueClass: 'text-primary',
			sub: 'Tuntas dengan dokumentasi resmi'
		}
	]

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
		onlyOverdue

	const resetFilters = () => {
		setSearchInput('')
		setDebouncedSearch('')
		setSelectedItem({ status: 'Semua Status', kategori: 'Semua Kategori' })
		setOnlyOverdue(false)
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
			ids: onlyOverdue ? overdueIds : undefined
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
		a.download = `antrean-verifikasi-${todayDate}.csv`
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
						<Badge variant="tint">
							Total Antrean: {data ? `${data.totalArchive} Tiket` : 'Memuat...'}
						</Badge>
						{slaLoading ? (
							<Badge variant="outline">Memuat SLA...</Badge>
						) : overdueData ? (
							<Link href="/petugas?tab=sla">
								<Badge
									variant={overdueData.totalOverdue > 0 ? 'navy' : 'tint'}
									className="cursor-pointer transition-opacity hover:opacity-85"
								>
									{overdueData.totalOverdue > 0 && (
										<AlertTriangle className="size-3" aria-hidden="true" />
									)}
									{overdueData.totalOverdue > 0
										? `${overdueData.totalOverdue} Melewati SLA · Pantau`
										: `SLA Terkendali (${overdueData.totalActive} Aktif)`}
								</Badge>
							</Link>
						) : null}
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={exporting || loading || pagination.totalItems === 0}
							onClick={() => void exportCsv()}
						>
							<Download className="size-3.5" aria-hidden="true" />
							{exporting ? 'Menyiapkan CSV...' : 'Ekspor Antrean (.CSV)'}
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
						Gagal mengekspor CSV: {exportError}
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
							{loading && !data ? '–' : kpi.count}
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
								value={searchInput}
								onChange={(e) => {
									setSearchInput(e.target.value)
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
									status: (val ?? 'Semua Status') as TLogStatusFilter
								}))
								setPage(1)
							}}
						>
							<SelectTrigger className="h-9 w-full bg-background sm:w-44">
								<SelectValue placeholder="Filter status" />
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
							<SelectTrigger className="h-9 w-full bg-background sm:w-48">
								<SelectValue placeholder="Filter kategori" />
							</SelectTrigger>
							<SelectContent>
								{kategoriOptions.map((item) => (
									<SelectItem key={item} value={item}>
										{item}
									</SelectItem>
								))}
							</SelectContent>
						</Select>

						<Button
							type="button"
							variant={onlyOverdue ? 'navy' : 'outline'}
							size="sm"
							disabled={slaLoading}
							aria-pressed={onlyOverdue}
							onClick={() => {
								setOnlyOverdue((prev) => !prev)
								setPage(1)
							}}
						>
							<AlertTriangle className="size-3.5" aria-hidden="true" />
							Melewati SLA
						</Button>
					</div>

					<div className="flex items-center gap-3 text-xs">
						<span className="text-muted-foreground">
							{loading
								? 'Memuat...'
								: `${pagination.totalItems} pengaduan ditemukan`}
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
								Gagal memuat antrean verifikasi
							</p>
							<p className="mt-1 text-xs text-muted-foreground">{error}</p>
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => void loadQueue()}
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
								{items.map((pengaduan) => {
									const formattedDate = formatTanggal(pengaduan.createdAt)
									const slaDisplay = computeRowSlaDisplay(
										pengaduan,
										overdueMap,
										todayDate
									)

									return (
										<TableRow key={pengaduan.id}>
											<TableCell data-label="ID Tiket" className="align-top">
												<p className="font-mono text-xs font-bold text-foreground">
													{pengaduan.tiket}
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
												className={`text-xs ${slaDisplay.className}`}
											>
												{slaDisplay.text}
											</TableCell>
											<TableCell data-label="Status">
												<Badge variant={statusBadgeVariant(pengaduan.status)}>
													{statusDisplayLabel(pengaduan.status)}
												</Badge>
											</TableCell>
											<TableCell
												data-label="Tindakan"
												className="sm:text-right"
											>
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

						{items.length === 0 && (
							<div className="border-t border-border px-6 py-12 text-center">
								<p className="text-sm font-semibold text-foreground">
									Tidak ada pengaduan yang sesuai filter
								</p>
								<p className="mt-1 text-xs text-muted-foreground">
									Ubah kata kunci pencarian atau reset filter status dan
									kategori.
								</p>
							</div>
						)}

						{/* Pagination Footer */}
						<div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-3.5 text-xs text-muted-foreground">
							<p>
								Menampilkan{' '}
								<span className="font-semibold text-foreground">
									{pagination.totalItems === 0
										? 0
										: `${startIndex}–${endIndex}`}
								</span>{' '}
								dari {pagination.totalItems} pengaduan ({ITEMS_PER_PAGE} baris
								per halaman)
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
