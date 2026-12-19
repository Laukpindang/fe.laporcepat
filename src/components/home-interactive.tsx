'use client'

import {
	ArrowRight,
	MapPin,
	Minus,
	Plus,
	RotateCcw,
	Search
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type {
	MapDistrictPin,
	PengaduanUiStatus,
	PublicComplaintItem
} from '@/schemas/pengaduan.schema'
import {
	getPublicFeed,
	getPublicMap,
	trackComplaint
} from '@/server/pengaduan'

function statusBadgeVariant(status: PengaduanUiStatus) {
	switch (status) {
		case 'Diterima':
			return 'secondary' as const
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

export function QuickTicketTracker() {
	const router = useRouter()
	const [query, setQuery] = useState('')
	const [submitted, setSubmitted] = useState(false)
	const [matches, setMatches] = useState<PublicComplaintItem[]>([])
	const [searching, setSearching] = useState(false)
	const [searchError, setSearchError] = useState('')
	const [contohTiket, setContohTiket] = useState<string | null>(null)

	const trimmed = query.trim()

	useEffect(() => {
		let cancelled = false
		getPublicFeed({ limit: 1 }).then((res) => {
			if (!cancelled && res.success && res.data[0]) {
				setContohTiket(res.data[0].id)
			}
		})
		return () => {
			cancelled = true
		}
	}, [])

	useEffect(() => {
		if (trimmed.length < 2) {
			setMatches([])
			setSearchError('')
			return
		}
		let cancelled = false
		setSearching(true)
		const timer = setTimeout(async () => {
			const res = await trackComplaint({ query: trimmed, limit: 3 })
			if (cancelled) return
			setSearching(false)
			if (res.success) {
				setMatches(res.data)
				setSearchError('')
			} else {
				setMatches([])
				setSearchError(res.error)
			}
		}, 350)
		return () => {
			cancelled = true
			clearTimeout(timer)
		}
	}, [trimmed])

	async function handleSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault()
		setSubmitted(true)
		if (trimmed.length < 2) return
		const res = await trackComplaint({ query: trimmed, limit: 3 })
		if (!res.success) {
			setSearchError(res.error)
			return
		}
		setMatches(res.data)
		const exact = res.data.find(
			(item) => item.id.toLowerCase() === trimmed.toLowerCase()
		)
		if (exact) {
			router.push(`/pengaduan/${exact.id}`)
		}
	}

	return (
		<section
			id="lacak"
			aria-labelledby="lacak-title"
			className="relative z-20 -mt-6 mx-auto max-w-[1280px] rounded-2xl border border-border bg-card p-4 shadow-lg sm:-mt-10 sm:p-7"
		>
			<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
				<div className="flex items-start gap-3.5 sm:items-center">
					<div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
						<Search className="size-5" aria-hidden="true" />
					</div>
					<div>
						<h2
							id="lacak-title"
							className="text-base font-bold text-foreground"
						>
							Sudah Melapor? Lacak Status Pengaduan Anda
						</h2>
						<p className="mt-0.5 text-xs text-muted-foreground">
							Pantau verifikasi petugas, disposisi OPD, dan sisa batas waktu SLA
							secara terbuka.
						</p>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Badge variant="outline">Diterima</Badge>
					<Badge variant="tint">Diverifikasi</Badge>
					<Badge variant="secondary">Diproses</Badge>
					<Badge variant="navy">Selesai</Badge>
				</div>
			</div>

			<form
				onSubmit={handleSubmit}
				className="mt-5 flex flex-col gap-3 sm:flex-row"
			>
				<Input
					type="search"
					value={query}
					onChange={(e) => {
						setQuery(e.target.value)
						if (submitted) setSubmitted(false)
					}}
					placeholder={`Masukkan nomor tiket${contohTiket ? ` (contoh: ${contohTiket})` : ''} atau kata kunci kecamatan...`}
					className="h-11 flex-1 bg-background"
					aria-label="Cari nomor tiket atau kecamatan"
				/>
				<Button
					type="submit"
					size="lg"
					className="h-11 w-full shrink-0 px-6 sm:w-auto"
				>
					Lacak Pengaduan
					<ArrowRight className="size-4" aria-hidden="true" />
				</Button>
			</form>

			{(trimmed.length > 0 || submitted) && (
				<div className="mt-4 border-t border-border pt-4">
					{trimmed.length < 2 ? (
						<p className="text-xs text-muted-foreground">
							Masukkan nomor tiket
							{contohTiket && (
								<>
									{' '}
									seperti{' '}
									<button
										type="button"
										onClick={() => setQuery(contohTiket)}
										className="font-mono font-semibold text-primary underline-offset-4 hover:underline"
									>
										{contohTiket}
									</button>
								</>
							)}{' '}
							atau minimal 2 huruf nama kecamatan, judul, atau kategori.
						</p>
					) : searching ? (
						<p className="text-sm text-muted-foreground">Mencari pengaduan...</p>
					) : searchError ? (
						<p role="alert" className="text-sm text-destructive">
							{searchError}
						</p>
					) : matches.length === 0 ? (
						<p className="text-sm text-muted-foreground">
							Tiket atau laporan dengan kata kunci &ldquo;{trimmed}&rdquo; tidak
							ditemukan. Periksa kembali nomor tiket atau lihat daftar di{' '}
							<Link
								href="/pengaduan"
								className="font-semibold text-primary hover:underline"
							>
								Pengaduan Saya
							</Link>
							.
						</p>
					) : (
						<div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
							{matches.slice(0, 3).map((item) => (
								<Link
									key={item.id}
									href={`/pengaduan/${item.id}`}
									className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-muted/40 p-3.5 transition-colors hover:border-primary/40 hover:bg-accent/50"
								>
									<div className="flex items-center justify-between gap-2">
										<span className="font-mono text-xs font-semibold text-primary">
											{item.id}
										</span>
										<Badge variant={statusBadgeVariant(item.status)}>
											{item.status}
										</Badge>
									</div>
									<p className="line-clamp-1 text-sm font-semibold text-foreground">
										{item.judul}
									</p>
									<p className="text-xs text-muted-foreground">
										Kec. {item.kecamatan} · {item.pelapor} · {item.sisaSla}
									</p>
								</Link>
							))}
						</div>
					)}
				</div>
			)}
		</section>
	)
}

type MapFilter = 'Semua' | 'Diproses' | 'Diverifikasi' | 'Selesai'

const MAP_FILTERS: MapFilter[] = ['Semua', 'Diproses', 'Diverifikasi', 'Selesai']

const PIN_DOT_CLASS: Record<Exclude<MapFilter, 'Semua'>, string> = {
	Diproses: 'bg-slate-500',
	Diverifikasi: 'bg-gov-blue',
	Selesai: 'bg-blue-400'
}

function pinCount(pin: MapDistrictPin, filter: MapFilter) {
	return filter === 'Semua' ? pin.total : pin.perStatus[filter]
}

function dominantStatus(pin: MapDistrictPin) {
	return (['Diproses', 'Diverifikasi', 'Selesai'] as const).reduce((a, b) =>
		pin.perStatus[b] > pin.perStatus[a] ? b : a
	)
}

/** Proyeksikan koordinat pin ke area peta berdasarkan sebaran data (menjauhi tombol zoom) */
function pinPosition(pin: MapDistrictPin, pins: MapDistrictPin[]) {
	const lats = pins.map((p) => p.latitude)
	const lngs = pins.map((p) => p.longitude)
	const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)]
	const [minLng, maxLng] = [Math.min(...lngs), Math.max(...lngs)]
	const x = maxLng > minLng ? (pin.longitude - minLng) / (maxLng - minLng) : 0.5
	const y = maxLat > minLat ? (maxLat - pin.latitude) / (maxLat - minLat) : 0.5
	return { left: `${12 + x * 70}%`, top: `${20 + y * 65}%` }
}

export function RegionalMapAndFeed() {
	const [activeStatus, setActiveStatus] = useState<MapFilter>('Semua')
	const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null)
	const [zoom, setZoom] = useState(1)
	const [pins, setPins] = useState<MapDistrictPin[]>([])
	const [totalKecamatan, setTotalKecamatan] = useState<number | null>(null)
	const [feed, setFeed] = useState<PublicComplaintItem[]>([])
	const [feedLoading, setFeedLoading] = useState(true)
	const [feedError, setFeedError] = useState('')

	useEffect(() => {
		let cancelled = false
		getPublicMap().then((res) => {
			if (cancelled || !res.success) return
			setPins(res.data.pins)
			setTotalKecamatan(res.data.totalKecamatan)
		})
		return () => {
			cancelled = true
		}
	}, [])

	useEffect(() => {
		let cancelled = false
		setFeedLoading(true)
		getPublicFeed({
			status: activeStatus === 'Semua' ? undefined : activeStatus,
			districtId: selectedDistrict ?? undefined,
			limit: 3
		}).then((res) => {
			if (cancelled) return
			setFeedLoading(false)
			if (res.success) {
				setFeed(res.data)
				setFeedError('')
			} else {
				setFeed([])
				setFeedError(res.error)
			}
		})
		return () => {
			cancelled = true
		}
	}, [activeStatus, selectedDistrict])

	const selectedPin = useMemo(
		() => pins.find((pin) => pin.districtId === selectedDistrict) ?? null,
		[pins, selectedDistrict]
	)

	const handleZoomIn = () => setZoom((z) => Math.min(1.3, Number((z + 0.15).toFixed(2))))
	const handleZoomOut = () => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))

	return (
		<section
			id="peta"
			className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8 lg:px-20"
		>
			<div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
				<div>
					<p className="text-xs font-bold uppercase tracking-wider text-primary">
						TRANSPARANSI WILAYAH ·{' '}
						{totalKecamatan !== null ? `${totalKecamatan} ` : ''}KECAMATAN
						KABUPATEN BANDUNG
					</p>
					<h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
						Peta Sebaran &amp; Laporan Publik Terbaru
					</h2>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					{MAP_FILTERS.map((filter) => {
						const active = activeStatus === filter
						return (
							<button
								key={filter}
								type="button"
								onClick={() => setActiveStatus(filter)}
								aria-pressed={active}
								className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
									active
										? 'border-gov-navy bg-gov-navy text-white dark:border-primary dark:bg-primary'
										: 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
								}`}
							>
								{filter === 'Semua' && totalKecamatan !== null
									? `Semua (${totalKecamatan} Kec.)`
									: filter}
							</button>
						)
					})}
				</div>
			</div>

			<div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
				{/* Left: Stylized Regional Map Card */}
				<div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-xs">
					<div className="relative h-[260px] overflow-hidden rounded-xl border border-border bg-slate-100/70 sm:h-[340px] dark:bg-slate-900/70">
						<div
							className="absolute inset-0 transition-transform duration-300 ease-out"
							style={{ transform: `scale(${zoom})` }}
						>
							<svg
								viewBox="0 0 720 340"
								className="h-full w-full"
								aria-hidden="true"
							>
								<title>Peta skematis sebaran pengaduan Kabupaten Bandung</title>
								<path
									d="M60 110 L170 65 L320 50 L495 45 L645 90 L670 215 L550 295 L350 305 L180 285 L75 220 Z"
									className="fill-blue-50/80 stroke-blue-200/80 dark:fill-slate-800/60 dark:stroke-slate-700"
									strokeWidth="2"
								/>
								<path
									d="M115 155 Q240 120 365 145 T610 135"
									fill="none"
									className="stroke-blue-300/70 dark:stroke-blue-800/60"
									strokeWidth="4"
									strokeLinecap="round"
								/>
								<path
									d="M140 230 Q300 200 430 225 T620 205"
									fill="none"
									className="stroke-slate-300/70 dark:stroke-slate-700/60"
									strokeWidth="2"
									strokeDasharray="6 6"
								/>
								<path
									d="M285 60 L295 295 M475 55 L465 285"
									fill="none"
									className="stroke-slate-300/50 dark:stroke-slate-700/40"
									strokeWidth="1.5"
								/>
							</svg>

							{pins.map((pin) => {
								const isSelected = selectedDistrict === pin.districtId
								const count = pinCount(pin, activeStatus)
								const statusVisible = count > 0

								return (
									<button
										key={pin.districtId}
										type="button"
										onClick={() =>
											setSelectedDistrict((prev) =>
												prev === pin.districtId ? null : pin.districtId
											)
										}
										aria-pressed={isSelected}
										style={pinPosition(pin, pins)}
										className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-semibold shadow-sm transition-all sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs ${
											isSelected
												? 'z-20 scale-105 border-primary bg-primary text-primary-foreground ring-4 ring-primary/20'
												: statusVisible
													? 'z-10 border-border bg-card text-foreground hover:border-primary/50 hover:shadow-md'
													: 'z-0 border-border/60 bg-card/60 text-muted-foreground opacity-45'
										}`}
									>
										<span
											aria-hidden="true"
											className={`size-2 rounded-full ${
												isSelected
													? 'bg-white'
													: PIN_DOT_CLASS[
															activeStatus === 'Semua'
																? dominantStatus(pin)
																: activeStatus
														]
											}`}
										/>
										<span>
											{pin.kecamatan} · {count}
										</span>
									</button>
								)
							})}
						</div>

						{/* Map Zoom Controls */}
						<div className="absolute top-3 right-3 z-20 flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xs">
							<button
								type="button"
								onClick={handleZoomIn}
								aria-label="Perbesar peta"
								className="flex size-8 items-center justify-center border-b border-border text-foreground transition-colors hover:bg-muted disabled:opacity-40"
								disabled={zoom >= 1.3}
							>
								<Plus className="size-4" aria-hidden="true" />
							</button>
							<button
								type="button"
								onClick={handleZoomOut}
								aria-label="Perkecil peta"
								className="flex size-8 items-center justify-center text-foreground transition-colors hover:bg-muted disabled:opacity-40"
								disabled={zoom <= 1}
							>
								<Minus className="size-4" aria-hidden="true" />
							</button>
						</div>
					</div>

					<div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-muted-foreground">
						<div className="flex flex-wrap items-center gap-4">
							<span className="inline-flex items-center gap-1.5">
								<span className="size-2 rounded-full bg-slate-500" />
								Diproses
							</span>
							<span className="inline-flex items-center gap-1.5">
								<span className="size-2 rounded-full bg-gov-blue" />
								Diverifikasi
							</span>
							<span className="inline-flex items-center gap-1.5">
								<span className="size-2 rounded-full bg-blue-400" />
								Selesai
							</span>
						</div>

						{selectedDistrict && (
							<button
								type="button"
								onClick={() => setSelectedDistrict(null)}
								className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
							>
								<RotateCcw className="size-3" aria-hidden="true" />
								Reset ({selectedPin?.kecamatan ?? 'wilayah'})
							</button>
						)}
					</div>
				</div>

				{/* Right: Laporan Publik Terverifikasi */}
				<div className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-xs">
					<div className="flex items-center justify-between gap-2 border-b border-border pb-4">
						<div className="flex items-center gap-2">
							<MapPin className="size-4 text-primary" aria-hidden="true" />
							<h3 className="text-base font-bold text-foreground">
								Laporan Publik Terverifikasi
							</h3>
						</div>
						<Link
							href="/pengaduan"
							className="text-xs font-semibold text-primary hover:underline"
						>
							Lihat Semua →
						</Link>
					</div>

					<div className="mt-4 flex flex-1 flex-col gap-3">
						{feedLoading ? (
							<p className="text-sm text-muted-foreground">
								Memuat laporan publik...
							</p>
						) : feedError ? (
							<p role="alert" className="text-sm text-destructive">
								{feedError}
							</p>
						) : feed.length === 0 ? (
							<div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
								<p className="text-sm font-semibold text-foreground">
									Belum ada laporan untuk filter ini
								</p>
								<p className="mt-1 text-xs text-muted-foreground">
									Coba pilih status lain atau reset wilayah kecamatan yang
									dipilih.
								</p>
							</div>
						) : (
							feed.map((item) => (
								<Link
									key={item.id}
									href={`/pengaduan/${item.id}`}
									className="group rounded-xl border border-border bg-background p-4 transition-all hover:border-primary/40 hover:bg-accent/30"
								>
									<div className="flex items-center justify-between gap-2">
										<span className="text-[11px] font-medium text-muted-foreground">
											<span className="font-mono">{item.id}</span> ·{' '}
											{item.kategori}
										</span>
										<Badge variant={statusBadgeVariant(item.status)}>
											{item.status}
										</Badge>
									</div>
									<p className="mt-1.5 text-sm font-bold text-foreground group-hover:text-primary">
										{item.judul}
									</p>
									<p className="mt-1 text-xs text-muted-foreground">
										Pelapor: {item.pelapor} · Kec. {item.kecamatan} ·{' '}
										{item.sisaSla}
									</p>
								</Link>
							))
						)}
					</div>
				</div>
			</div>
		</section>
	)
}
