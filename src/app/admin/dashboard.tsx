'use client'

import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	type ChartConfig,
	ChartContainer,
	ChartLegend,
	ChartLegendContent,
	ChartTooltip,
	ChartTooltipContent
} from '@/components/ui/chart'
import { Progress } from '@/components/ui/progress'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger
} from '@/components/ui/tooltip'
import { upCaseFirstLetter } from '@/lib/utils'
import {
	type ActivityType,
	type AdminDashboardData,
	type CategoryStat,
	type DashboardSummaryItem,
	type DistrictStat,
	getAdminDashboardData
} from '@/server/admin'

const chartConfig = {
	masuk: {
		label: 'Masuk',
		color: 'var(--chart-1)'
	},
	selesai: {
		label: 'Selesai',
		color: 'var(--chart-2)'
	}
} satisfies ChartConfig

function kpiBadgeMeta(s: DashboardSummaryItem) {
	if (s.delta == null) {
		return {
			text: s.note ?? '-',
			variant: 'secondary' as const
		}
	}
	const sign = s.delta > 0 ? '+' : ''
	const suffix =
		s.deltaUnit === '%'
			? `% ${s.note ?? ''}`
			: s.deltaUnit
				? ` ${s.deltaUnit} baru`
				: ''
	return {
		text: `${sign}${s.delta}${suffix}`.trim(),
		variant: 'tint' as const
	}
}

function kpiSubtext(s: DashboardSummaryItem) {
	switch (s.id) {
		case 'total':
			return 'Total pengaduan masuk sepanjang waktu'
		case 'aktif':
			return 'Dalam proses verifikasi & disposisi OPD'
		case 'selesaiBulanIni':
			return 'Pengaduan tuntas pada bulan berjalan'
		case 'pengguna':
			return 'Akun warga, petugas & admin aktif'
	}
}

const activityDotColor: Record<ActivityType, string> = {
	verifikasi: 'bg-primary',
	pengaduanBaru: 'bg-slate-400',
	selesai: 'bg-gov-navy dark:bg-blue-300',
	penggunaBaru: 'bg-blue-400',
	melewatiSla: 'bg-slate-600 dark:bg-slate-300'
}

export default function AdminDashboard() {
	const [periode, setPeriode] = useState<'semester' | 'setahun'>('semester')
	const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(
		null
	)
	const [memuat, setMemuat] = useState(true)
	const [error, setError] = useState('')

	useEffect(() => {
		let active = true
		getAdminDashboardData()
			.then((result) => {
				if (!active) return
				if (result.success) {
					setDashboardData(result.data)
				} else {
					setError(result.error)
				}
			})
			.catch((err: unknown) => {
				if (!active) return
				setError(
					err instanceof Error
						? err.message
						: 'Gagal memuat data dashboard dari database'
				)
			})
			.finally(() => {
				if (active) setMemuat(false)
			})
		return () => {
			active = false
		}
	}, [])

	const ringkasan = dashboardData?.ringkasan ?? []
	const tren = dashboardData?.trenPengaduan ?? []
	const trenAktif = periode === 'semester' ? tren.slice(-6) : tren

	return (
		<div className="space-y-6">
			{/* Breadcrumb & Header */}
			<div>
				<nav
					aria-label="Breadcrumb"
					className="flex items-center gap-2 text-xs text-muted-foreground"
				>
					<span>Portal Admin</span>
					<span aria-hidden="true">/</span>
					<span className="font-medium text-foreground">
						Dashboard Eksekutif
					</span>
				</nav>

				<div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
							Dashboard Admin
						</h1>
						<p className="mt-1.5 text-sm text-muted-foreground">
							Ringkasan laporan dan statistik layanan pengaduan Kabupaten
							Bandung.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<Select
							value={periode}
							onValueChange={(val) => {
								if (val === 'semester' || val === 'setahun') {
									setPeriode(val)
								}
							}}
						>
							<SelectTrigger className="h-9 w-full bg-card sm:w-52">
								<SelectValue placeholder="Pilih periode" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="semester">
									Periode: 6 Bulan Terakhir
								</SelectItem>
								<SelectItem value="setahun">
									Periode: 12 Bulan Terakhir
								</SelectItem>
							</SelectContent>
						</Select>

						<Button type="button" size="sm" onClick={() => window.print()}>
							<Printer className="size-3.5" aria-hidden="true" />
							Unduh Laporan (.PDF)
						</Button>
					</div>
				</div>
			</div>

			{error && (
				<div
					role="alert"
					className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
				>
					Gagal memuat data dashboard: {error}
				</div>
			)}
			{memuat && (
				<output aria-live="polite" className="text-sm text-muted-foreground">
					Memuat agregasi dashboard dari database...
				</output>
			)}

			{/* 4 Executive KPI Cards */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{ringkasan.map((s) => {
					const badge = kpiBadgeMeta(s)
					const valueColor =
						s.id === 'selesaiBulanIni' || s.id === 'pengguna'
							? 'text-primary'
							: 'text-foreground'

					return (
						<div
							key={s.id}
							className="rounded-xl border border-border bg-card p-5 shadow-xs"
						>
							<div className="flex items-center justify-between gap-2">
								<p className="text-xs font-semibold text-muted-foreground">
									{s.label}
								</p>
								<Badge variant={badge.variant}>{badge.text}</Badge>
							</div>
							<p
								className={`mt-3 text-2xl font-bold tracking-tight tabular-nums ${valueColor}`}
							>
								{s.value.toLocaleString('id-ID')}
							</p>
							<p className="mt-1 text-xs text-muted-foreground">
								{kpiSubtext(s)} ({upCaseFirstLetter(s.unit)})
							</p>
						</div>
					)
				})}
			</div>

			{/* Trend Chart */}
			<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
				<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className="text-base font-bold text-foreground">
							Tren Pengaduan Masuk vs. Selesai (
							{periode === 'semester' ? '6 Bulan' : '12 Bulan'} Terakhir)
						</h2>
						<p className="mt-0.5 text-xs text-muted-foreground">
							Perbandingan volume laporan warga masuk terhadap penyelesaian
							lintas OPD Kabupaten Bandung.
						</p>
					</div>

					<div className="inline-flex rounded-lg border border-border bg-muted p-1">
						<button
							type="button"
							onClick={() => setPeriode('semester')}
							aria-pressed={periode === 'semester'}
							className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
								periode === 'semester'
									? 'bg-card text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							}`}
						>
							6 Bulan
						</button>
						<button
							type="button"
							onClick={() => setPeriode('setahun')}
							aria-pressed={periode === 'setahun'}
							className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
								periode === 'setahun'
									? 'bg-card text-foreground shadow-xs'
									: 'text-muted-foreground hover:text-foreground'
							}`}
						>
							12 Bulan
						</button>
					</div>
				</div>

				<div className="mt-5">
					<ChartContainer
						config={chartConfig}
						className="aspect-auto h-72 w-full"
					>
						<BarChart accessibilityLayer data={trenAktif}>
							<CartesianGrid vertical={false} />
							<XAxis
								dataKey="bulan"
								tickLine={false}
								tickMargin={10}
								axisLine={false}
								tickFormatter={(value) => value.slice(0, 3)}
							/>
							<ChartTooltip
								cursor={false}
								content={<ChartTooltipContent indicator="dashed" />}
							/>
							<ChartLegend content={<ChartLegendContent />} />
							<Bar dataKey="masuk" fill="var(--color-masuk)" radius={6} />
							<Bar dataKey="selesai" fill="var(--color-selesai)" radius={6} />
						</BarChart>
					</ChartContainer>
				</div>
			</section>

			{/* 2-Column Progress Cards */}
			<div className="grid gap-6 lg:grid-cols-2">
				<ProgressCard
					title="Pengaduan per Kategori"
					desc="Total sepanjang waktu"
					kategoriData={dashboardData?.kategori ?? []}
				/>
				<ProgressCard
					title="Pengaduan per Kecamatan (Top 8)"
					desc="8 kecamatan tertinggi"
					kecamatanData={dashboardData?.kecamatan ?? []}
				/>
			</div>

			{/* 2-Column Bottom Row */}
			<div className="grid gap-6 lg:grid-cols-2">
				<DistributionChart data={dashboardData?.distribusiStatus ?? []} />

				<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
					<div className="flex items-center justify-between gap-2 border-b border-border pb-4">
						<h2 className="text-base font-bold text-foreground">
							Aktivitas Terbaru Sistem
						</h2>
						<span className="text-xs text-muted-foreground">
							Kejadian terakhir di sistem
						</span>
					</div>

					<ul className="divide-y divide-border">
						{dashboardData?.aktivitasTerbaru.map((a) => (
							<li
								key={a.id}
								className="flex flex-col items-start justify-between gap-1.5 py-3.5 text-xs sm:flex-row sm:items-center sm:gap-4"
							>
								<span className="flex items-center gap-2.5">
									<span
										aria-hidden="true"
										className={`size-2 shrink-0 rounded-full ${activityDotColor[a.jenis]}`}
									/>
									<span
										className={
											a.jenis === 'melewatiSla'
												? 'font-semibold text-foreground'
												: 'font-medium text-foreground'
										}
									>
										{a.pesan}
									</span>
								</span>
								<span className="shrink-0 text-muted-foreground">
									{a.waktu}
								</span>
							</li>
						))}
						{!memuat && !dashboardData?.aktivitasTerbaru.length && (
							<li className="py-6 text-center text-xs text-muted-foreground">
								Belum ada aktivitas di database.
							</li>
						)}
					</ul>
				</section>
			</div>
		</div>
	)
}

type ProgressCardBase = {
	title: string
	desc: string
}

type ProgressCardProps = ProgressCardBase &
	(
		| { kategoriData: CategoryStat[]; kecamatanData?: never }
		| { kecamatanData: DistrictStat[]; kategoriData?: never }
	)

function ProgressCard({
	title,
	desc,
	kategoriData,
	kecamatanData
}: ProgressCardProps) {
	const kategoriMax = kategoriData
		? Math.max(1, ...kategoriData.map((r) => r.total))
		: 0
	const kecamatanMax = kecamatanData
		? Math.max(1, ...kecamatanData.map((r) => r.total))
		: 0

	return (
		<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
			<div className="flex items-center justify-between gap-2 border-b border-border pb-4">
				<h2 className="text-base font-bold text-foreground">{title}</h2>
				<span className="text-xs text-muted-foreground">{desc}</span>
			</div>

			<ul className="mt-5 space-y-4">
				{kategoriData?.map((k) => (
					<li key={k.kategori} className="space-y-1.5">
						<div className="flex items-center justify-between text-xs">
							<span className="font-medium text-foreground">{k.kategori}</span>
							<span className="font-bold tabular-nums text-primary">
								{k.total.toLocaleString('id-ID')}
							</span>
						</div>
						<Progress value={(k.total / kategoriMax) * 100} />
					</li>
				))}
				{kategoriData && kategoriData.length === 0 && (
					<li className="text-xs text-muted-foreground">
						Belum ada pengaduan di database.
					</li>
				)}

				{kecamatanData?.map((k, index) => (
					<li key={k.kecamatan} className="space-y-1.5">
						<div className="flex items-center justify-between text-xs">
							<span className="font-medium text-foreground">
								{index + 1}. {k.kecamatan}
							</span>
							<span className="font-bold tabular-nums text-foreground">
								{k.total.toLocaleString('id-ID')}
							</span>
						</div>
						<Progress value={(k.total / kecamatanMax) * 100} />
					</li>
				))}
				{kecamatanData && kecamatanData.length === 0 && (
					<li className="text-xs text-muted-foreground">
						Belum ada pengaduan di database.
					</li>
				)}
			</ul>
		</section>
	)
}

function DistributionChart({
	data
}: {
	data: AdminDashboardData['distribusiStatus']
}) {
	const grandTotal = data.reduce((sum, d) => sum + d.total, 0)

	const statusColor: Record<string, string> = {
		Selesai: 'bg-gov-navy dark:bg-blue-400',
		Diproses: 'bg-primary',
		Menunggu: 'bg-slate-400',
		Ditolak: 'bg-slate-300 dark:bg-slate-600'
	}

	const statusTextColor: Record<string, string> = {
		Selesai: 'text-gov-navy dark:text-blue-300',
		Diproses: 'text-primary',
		Menunggu: 'text-foreground',
		Ditolak: 'text-muted-foreground'
	}

	return (
		<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
			<div className="flex items-center justify-between gap-2 border-b border-border pb-4">
				<h2 className="text-base font-bold text-foreground">
					Distribusi Status Pengaduan
				</h2>
				<span className="text-xs text-muted-foreground">
					Total {grandTotal.toLocaleString('id-ID')} pengaduan
				</span>
			</div>

			{/* Interactive Tooltip Stacked Bar */}
			<div className="mt-5">
				<TooltipProvider delay={0}>
					<div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
						{data.map((d) => (
							<Tooltip key={d.status}>
								<TooltipTrigger
									render={
										<div
											className={`${statusColor[d.status] ?? 'bg-primary'} h-full transition-opacity hover:opacity-80`}
											style={{
												width: `${grandTotal === 0 ? 0 : (d.total / grandTotal) * 100}%`,
												minWidth: d.total > 0 ? 4 : 0
											}}
											role="img"
											aria-label={`${d.status}: ${d.total.toLocaleString('id-ID')}`}
										/>
									}
								/>
								<TooltipContent
									render={
										<div>
											{d.status}: {d.total.toLocaleString('id-ID')} ({d.persen}
											%)
										</div>
									}
								/>
							</Tooltip>
						))}
					</div>
				</TooltipProvider>
			</div>

			{/* Status Breakdown Rows */}
			<ul className="mt-5 space-y-3">
				{data.map((d) => (
					<li
						key={d.status}
						className="grid grid-cols-[96px_1fr_auto] items-center gap-3 text-xs"
					>
						<span
							className={`font-semibold ${statusTextColor[d.status] ?? 'text-foreground'}`}
						>
							{d.status}
						</span>
						<div className="h-2 overflow-hidden rounded-full bg-muted">
							<div
								className={`h-full rounded-full ${statusColor[d.status] ?? 'bg-primary'}`}
								style={{ width: `${d.persen}%` }}
							/>
						</div>
						<span className="tabular-nums text-muted-foreground">
							<strong className="text-foreground">
								{d.total.toLocaleString('id-ID')}
							</strong>{' '}
							({d.persen}%)
						</span>
					</li>
				))}
			</ul>
		</section>
	)
}
