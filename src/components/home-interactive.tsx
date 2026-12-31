'use client'

import { ArrowRight, Search } from 'lucide-react'
import Link from 'next/link'
import { type FormEvent, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Status_pengaduan } from '@/const/pengaduan'
import type { LacakPengaduan, PengaduanPublik } from '@/schemas/pengaduan.schema'
import { getPublicFeed, trackComplaint } from '@/server/pengaduan'

function statusBadgeVariant(status: Status_pengaduan) {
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
	const [query, setQuery] = useState('')
	const [submitted, setSubmitted] = useState(false)
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState('')
	const [matches, setMatches] = useState<
		Array<PengaduanPublik & Partial<Pick<LacakPengaduan, 'timeline'>>>
	>([])

	const trimmed = query.trim()

	async function handleSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault()
		setSubmitted(true)
		setMatches([])
		setError('')
		if (!trimmed) return

		setLoading(true)
		try {
			if (/^PGD-\d{4}-\d{4}$/i.test(trimmed)) {
				const res = await trackComplaint(trimmed)
				if (res.success) setMatches([res.data])
				else setError(res.error)
			} else {
				const res = await getPublicFeed({ search: trimmed })
				if (res.success) setMatches(res.data)
				else setError(res.error)
			}
		} catch {
			setError('Gagal melacak pengaduan')
		} finally {
			setLoading(false)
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
					placeholder="Masukkan nomor tiket (contoh: PGD-2610-0142) atau kata kunci kecamatan..."
					className="h-11 flex-1 bg-background"
					aria-label="Cari nomor tiket atau kecamatan"
				/>
				<Button
					type="submit"
					size="lg"
					className="h-11 w-full shrink-0 px-6 sm:w-auto"
					disabled={loading}
				>
					Lacak Pengaduan
					<ArrowRight className="size-4" aria-hidden="true" />
				</Button>
			</form>

			{submitted && (
				<div className="mt-4 border-t border-border pt-4">
					{!trimmed ? (
						<p className="text-xs text-muted-foreground">
							Masukkan nomor tiket seperti{' '}
							<button
								type="button"
								onClick={() => setQuery('PGD-2610-0142')}
								className="font-mono font-semibold text-primary underline-offset-4 hover:underline"
							>
								PGD-2610-0142
							</button>{' '}
							atau nama kecamatan seperti Soreang, Banjaran, atau Cileunyi.
						</p>
					) : loading ? (
						<p className="text-sm text-muted-foreground">Mencari laporan...</p>
					) : error && error !== 'Tiket tidak ditemukan' ? (
						<p className="text-sm text-destructive">{error}</p>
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
							{matches.map((item) => (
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
										Kec. {item.kecamatan} · {item.sisaSla}
									</p>
									{item.timeline?.map((t) => (
										<p
											key={t.status + t.waktu}
											className="text-xs text-muted-foreground"
										>
											{t.status} · {t.waktu}
										</p>
									))}
								</Link>
							))}
						</div>
					)}
				</div>
			)}
		</section>
	)
}
