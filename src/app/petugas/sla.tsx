'use client'

import { ArrowRight, Printer } from 'lucide-react'
import Link from 'next/link'
import { Bar, BarChart, CartesianGrid, LabelList, XAxis } from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent
} from '@/components/ui/chart'
import { Progress } from '@/components/ui/progress'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from '@/components/ui/table'
import { type PengaduanKategori, SLA_STANDAR } from '@/const/pengaduan'
import { usePengaduan } from '@/hooks/usePengaduan'
import type { Pengaduan } from '@/lib/getPengaduan'
import { countDays, getTodayLocalDate, upCaseFirstLetter } from '@/lib/utils'
import {
	kinerjaOpd,
	type SlaSummaryItem,
	slaRingkasan,
	slaStandar,
	slaTren
} from './slaDummy'

const chartConfig = {
	persen: {
		label: 'Kepatuhan SLA (%)',
		color: 'var(--chart-2)'
	}
} satisfies ChartConfig

const formatDeltaBadge = (s: SlaSummaryItem) => {
	if (s.delta == null) return { text: 'Perlu Eskalasi', variant: 'navy' as const }
	const sign = s.delta > 0 ? '+' : ''
	const unit = s.deltaUnit === '%' ? '%' : s.deltaUnit ? ` ${s.deltaUnit}` : ''
	const text = `${sign}${s.delta}${unit}`
	if (s.id === 'waktuRespons') {
		return {
			text: `${text} lebih cepat`,
			variant: s.delta < 0 ? ('tint' as const) : ('secondary' as const)
		}
	}
	return {
		text,
		variant: s.delta >= 0 ? ('tint' as const) : ('secondary' as const)
	}
}

export default function SLA({
	tabSwitch
}: {
	tabSwitch: (tab: 'verifikasi' | 'sla' | 'log') => void
}) {
	const { pengaduanList } = usePengaduan('terlambat')
	const cutList = pengaduanList.slice(0, 5)

	const getKeterlambatan = (p: Pengaduan) => {
		const responsHari =
			SLA_STANDAR[p.kategori as PengaduanKategori]?.responsHari ?? 2
		return Math.max(1, countDays(p.tanggalMasuk, getTodayLocalDate()) - responsHari)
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
						Monitoring Kepatuhan SLA
					</span>
				</nav>

				<div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
							Monitoring Kepatuhan SLA &amp; Kinerja OPD
						</h1>
						<p className="mt-1.5 text-sm text-muted-foreground">
							Pantau capaian Service Level Agreement 6 bulan terakhir, standar
							kategori, dan pengaduan eskalasi OPD.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<Badge variant="outline">Periode: Okt 2026 (6 Bulan)</Badge>
						<Button type="button" size="sm" onClick={() => window.print()}>
							<Printer className="size-3.5" aria-hidden="true" />
							Unduh Laporan SLA
						</Button>
					</div>
				</div>
			</div>

			{/* 4 KPI Cards */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{slaRingkasan.map((s) => {
					const badge = formatDeltaBadge(s)
					const valueColor =
						s.id === 'kepatuhan'
							? 'text-primary'
							: s.id === 'waktuRespons'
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
								className={`mt-3 text-2xl font-bold tracking-tight ${valueColor}`}
							>
								{s.value} {upCaseFirstLetter(s.unit)}
							</p>
							<p className="mt-1 text-xs text-muted-foreground">
								{s.note ?? 'Dibandingkan rata-rata bulan sebelumnya'}
							</p>
						</div>
					)
				})}
			</div>

			{/* Row 2: SLA Trend Chart + Kinerja OPD */}
			<div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
				<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
					<div className="flex items-center justify-between gap-2">
						<div>
							<h2 className="text-base font-bold text-foreground">
								Tren Kepatuhan SLA (6 Bulan Terakhir)
							</h2>
							<p className="mt-0.5 text-xs text-muted-foreground">
								Persentase pengaduan selesai tepat waktu per bulan.
							</p>
						</div>
						<Badge variant="tint">Target Daerah: 90%</Badge>
					</div>

					<div className="mt-5">
						<ChartContainer config={chartConfig} className="h-64 w-full">
							<BarChart
								accessibilityLayer
								data={slaTren}
								margin={{ top: 24 }}
							>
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
									content={
										<ChartTooltipContent formatter={(value) => `${value}%`} />
									}
								/>
								<Bar dataKey="persen" fill="var(--color-persen)" radius={8}>
									<LabelList
										position="top"
										offset={10}
										className="fill-foreground"
										fontSize={12}
										formatter={(value: unknown) => `${value}%`}
									/>
								</Bar>
							</BarChart>
						</ChartContainer>
					</div>
				</section>

				<section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
					<div className="flex items-center justify-between gap-2">
						<div>
							<h2 className="text-base font-bold text-foreground">
								Kinerja Kepatuhan SLA per OPD Disposisi
							</h2>
							<p className="mt-0.5 text-xs text-muted-foreground">
								Berdasarkan jumlah pengaduan yang ditangani bulan ini.
							</p>
						</div>
						<span className="text-xs font-medium text-muted-foreground">
							{kinerjaOpd.length} OPD
						</span>
					</div>

					<ul className="mt-5 space-y-4">
						{kinerjaOpd.map((opd) => (
							<li key={opd.opd} className="space-y-1.5">
								<div className="flex items-center justify-between gap-2 text-xs">
									<span className="font-semibold text-foreground">
										{opd.opd}
									</span>
									<span className="font-bold tabular-nums text-primary">
										{opd.tepatWaktuPersen}% · {opd.rataRataSelesaiHari} hari (
										{opd.ditangani} tiket)
									</span>
								</div>
								<Progress value={opd.tepatWaktuPersen} />
							</li>
						))}
					</ul>
				</section>
			</div>

			{/* Row 3: Standar SLA Table + Pengaduan Melewati Batas SLA */}
			<div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
				<section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
					<div className="flex items-center justify-between border-b border-border px-6 py-4">
						<div>
							<h2 className="text-base font-bold text-foreground">
								Standar Waktu Penyelesaian (SLA) per Kategori
							</h2>
							<p className="mt-0.5 text-xs text-muted-foreground">
								Batas waktu berlaku sejak pengaduan dinyatakan valid.
							</p>
						</div>
					</div>
					<Table responsive ariaLabel="Standar SLA per kategori">
						<TableHeader>
							<TableRow>
								<TableHead>Kategori Pengaduan</TableHead>
								<TableHead>Batas Respons</TableHead>
								<TableHead>Target Selesai</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{slaStandar.map((sla) => (
								<TableRow key={sla.kategori}>
									<TableCell
										data-label="Kategori"
										className="font-medium text-foreground"
									>
										{sla.kategori}
									</TableCell>
									<TableCell
										data-label="Batas Respons"
										className="font-semibold text-primary"
									>
										{sla.responsHari} hari kerja
									</TableCell>
									<TableCell
										data-label="Target Selesai"
										className="font-semibold text-foreground"
									>
										{sla.selesaiHari} hari kerja
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</section>

				<section className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs">
					<div>
						<div className="flex items-center justify-between gap-2">
							<div>
								<h2 className="text-base font-bold text-foreground">
									Pengaduan Melewati Batas SLA
								</h2>
								<p className="mt-0.5 text-xs text-muted-foreground">
									Laporan yang memerlukan eskalasi dan tindak lanjut segera.
								</p>
							</div>
							<Badge variant="navy">
								{cutList.length} Tiket Eskalasi
							</Badge>
						</div>

						<div className="mt-4 divide-y divide-border">
							{cutList.map((p) => (
								<Link
									key={p.id}
									href={`/petugas/verifikasi/${p.id}`}
									className="flex flex-col items-start justify-between gap-2 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-4"
								>
									<div className="min-w-0">
										<p className="truncate text-sm font-semibold text-foreground">
											{p.judul}
										</p>
										<p className="mt-0.5 text-xs text-muted-foreground">
											<span className="font-mono">{p.id}</span> · Kec.{' '}
											{p.kecamatan} · {p.opd || 'Belum disposisi'}
										</p>
									</div>
									<Badge variant="secondary">
										Lewat +{getKeterlambatan(p)} Hari
									</Badge>
								</Link>
							))}
						</div>
					</div>

					<Button
						type="button"
						variant="outline"
						className="mt-5 w-full"
						onClick={() => tabSwitch('log')}
					>
						Lihat Semua di Log Pengaduan
						<ArrowRight className="size-4" aria-hidden="true" />
					</Button>
				</section>
			</div>
		</div>
	)
}
