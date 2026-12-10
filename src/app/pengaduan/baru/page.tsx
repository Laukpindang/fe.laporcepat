'use client'

import Link from 'next/link'
import { type ChangeEvent, useRef, useState } from 'react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import { kecamatan } from '@/const/kecamatan'
import { KATEGORI_PELAPORAN_ICON } from '@/const/pengaduan'

const MAKS_UPLOAD_FOTO = 4
const MAKS_UPLOAD_MB = 5

interface IBagian {
	no: string
	judul: string
	children: React.ReactNode
}

function Bagian({ no, judul, children }: IBagian) {
	return (
		<section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
			<div className="mb-6 flex items-center gap-3">
				<span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">
					{no}
				</span>
				<h2 className="text-lg font-medium">{judul}</h2>
			</div>
			{children}
		</section>
	)
}

type Foto = {
	file: File
	url: string
}

export default function PengaduanBaruPage() {
	const [pilih, setPilih] = useState('')
	const [deskripsi, setDeskripsi] = useState('')
	const [foto, setFoto] = useState<Foto[]>([]) // { file, url }
	const [errorDetail, setErrorDetail] = useState('')
	const [uploaded, setUploaded] = useState(false)
	const inputFoto = useRef<HTMLInputElement>(null)

	function tambahFoto(e: ChangeEvent<HTMLInputElement, HTMLInputElement>) {
		setErrorDetail('')
		const baru = []
		for (const file of Array.from(e.target.files || [])) {
			if (!file.type.startsWith('image/')) {
				setErrorDetail('Hanya file gambar yang diperbolehkan.')
				continue
			}
			if (file.size > MAKS_UPLOAD_MB * 1024 * 1024) {
				setErrorDetail(`Ukuran foto maksimal ${MAKS_UPLOAD_MB} MB.`)
				continue
			}
			baru.push({ file, url: URL.createObjectURL(file) })
		}
		const gabung = [...foto, ...baru]
		if (gabung.length > MAKS_UPLOAD_FOTO) {
			setErrorDetail(`Maksimal ${MAKS_UPLOAD_FOTO} foto.`)
			gabung.slice(MAKS_UPLOAD_FOTO).forEach((f) => {
				URL.revokeObjectURL(f.url)
			})
		}
		setFoto(gabung.slice(0, MAKS_UPLOAD_FOTO))
		e.target.value = ''
	}

	function hapusFoto(i: number) {
		URL.revokeObjectURL(foto[i].url)
		setFoto(foto.filter((_, idx) => idx !== i))
	}

	function onSubmit(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault()
		if (!pilih) {
			setErrorDetail('Pilih kategori fasilitas terlebih dahulu.')
			return
		}
		// TODO: hubungkan ke backend nanti
		setUploaded(true)
		window.scrollTo({ top: 0, behavior: 'smooth' })
	}

	if (uploaded) {
		return (
			<div className="relative flex min-h-screen items-center justify-center overflow-hidden px-6 pb-24 pt-28">
				<div
					aria-hidden
					className="pointer-events-none absolute inset-x-0 top-0 h-120 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,color-mix(in_oklab,var(--success)_15%,transparent),transparent_70%)]"
				/>
				<div className="relative w-full max-w-lg rounded-2xl border border-border bg-card p-10 text-center">
					<div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
						<svg
							viewBox="0 0 20 20"
							className="h-7 w-7"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<title>Pengaduan terkirim</title>
							<path d="M4 10.5l4 4 8-9" />
						</svg>
					</div>
					<h1 className="mt-6 text-3xl font-semibold tracking-tight">
						Pengaduan terkirim
					</h1>
					<p className="mt-3 text-muted-foreground">
						Laporan Anda sudah kami terima dan akan segera diverifikasi oleh
						petugas.
					</p>
					<p className="mt-6 inline-block rounded-full border border-border bg-muted/50 px-4 py-2 font-mono text-sm text-foreground">
						Nomor tiket: PGD-2610-0143
					</p>
					<div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
						<Link
							href="/pengaduan"
							className="rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:bg-foreground/90"
						>
							Lihat pengaduan saya
						</Link>
						<button
							type="button"
							onClick={() => {
								setUploaded(false)
								setPilih('')
								setDeskripsi('')
								setFoto([])
							}}
							className="rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
						>
							Buat pengaduan lain
						</button>
					</div>
				</div>
			</div>
		)
	}

	return (
		<div className="relative min-h-screen overflow-hidden px-6 pb-24 pt-28">
			<div className="relative mx-auto max-w-3xl">
				<Link
					href="/pengaduan"
					className="text-sm text-muted-foreground transition hover:text-foreground"
				>
					← Pengaduan saya
				</Link>
				<h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
					Buat pengaduan
				</h1>
				<p className="mt-3 text-muted-foreground">
					Ceritakan masalahnya sejelas mungkin agar petugas dapat
					menindaklanjuti dengan cepat.
				</p>

				<form onSubmit={onSubmit} className="mt-10 space-y-5">
					{/* 1. Kategori */}
					<Bagian no="1" judul="Jenis fasilitas">
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
							{KATEGORI_PELAPORAN_ICON.map((k) => {
								const aktif = pilih === k.nama
								return (
									<button
										key={k.nama}
										type="button"
										onClick={() => {
											setPilih(k.nama)
											setErrorDetail('')
										}}
										aria-pressed={aktif}
										className={`flex flex-col items-start gap-3 rounded-xl border p-4 text-left text-sm transition ${
											aktif
												? 'border-foreground bg-foreground text-background'
												: 'border-border bg-muted/40 text-foreground hover:border-foreground/30 hover:bg-muted'
										}`}
									>
										<svg
											viewBox="0 0 24 24"
											className="h-5 w-5"
											fill="none"
											stroke="currentColor"
											strokeWidth="1.8"
											strokeLinecap="round"
											strokeLinejoin="round"
										>
											<title>{k.nama}</title>
											<path d={k.ikon} />
										</svg>
										{k.nama}
									</button>
								)
							})}
						</div>
					</Bagian>

					{/* 2. Detail */}
					<Bagian no="2" judul="Detail pengaduan">
						<div className="space-y-5">
							<div>
								<Label htmlFor="judul">Judul pengaduan</Label>
								<Input
									id="judul"
									type="text"
									required
									maxLength={100}
									placeholder="Contoh: Lampu jalan padam sejak seminggu"
								/>
							</div>
							<div>
								<Label htmlFor="deskripsi">Uraian masalah</Label>
								<Textarea
									id="deskripsi"
									required
									minLength={20}
									maxLength={1000}
									rows={5}
									value={deskripsi}
									onChange={(e) => setDeskripsi(e.target.value)}
									placeholder="Jelaskan apa yang terjadi, sejak kapan, dan dampaknya bagi warga sekitar."
								/>
								<p className="mt-1.5 text-right text-xs text-muted-foreground">
									{deskripsi.length}/1000
								</p>
							</div>
							<div>
								<Label htmlFor="tanggal">Tanggal kejadian</Label>
								<Input id="tanggal" type="date" required />
							</div>
						</div>
					</Bagian>

					{/* 3. Lokasi */}
					<Bagian no="3" judul="Lokasi">
						<div className="space-y-5">
							<div className="grid gap-5 sm:grid-cols-2">
								<div>
									<Label htmlFor="kecamatan">Kecamatan</Label>
									<Select items={kecamatan}>
										<SelectTrigger className="w-full">
											<SelectValue />
										</SelectTrigger>
										<SelectContent className="absolute">
											<SelectGroup>
												{kecamatan.map((item) => (
													<SelectItem key={item.value} value={item.value}>
														{item.label}
													</SelectItem>
												))}
											</SelectGroup>
										</SelectContent>
									</Select>
								</div>
								<div>
									<Label htmlFor="desa">Desa / Kelurahan</Label>
									<Input
										id="desa"
										type="text"
										required
										placeholder="Nama desa"
									/>
								</div>
							</div>
							<div>
								<Label htmlFor="alamat">Alamat / patokan lokasi</Label>
								<Input
									id="alamat"
									type="text"
									required
									placeholder="Contoh: Depan Pasar Banjaran, Jl. Raya Banjaran"
								/>
							</div>
							<div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
								<svg
									viewBox="0 0 24 24"
									className="h-7 w-7 text-muted-foreground"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.6"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<title>Peta lokasi</title>
									<path d="M12 21s7-6.2 7-11.5a7 7 0 10-14 0C5 14.800 12 21 12 21z" />
									<circle cx="12" cy="9.5" r="2.5" />
								</svg>
								<p className="text-sm text-muted-foreground">
									Peta untuk menandai titik lokasi akan tampil di sini.
								</p>
								<button
									type="button"
									className="rounded-full border border-border px-5 py-2 text-sm text-foreground transition hover:bg-muted"
								>
									Gunakan lokasi saya
								</button>
							</div>
						</div>
					</Bagian>

					{/* 4. Foto */}
					<Bagian no="4" judul="Foto bukti">
						<input
							ref={inputFoto}
							type="file"
							accept="image/*"
							multiple
							className="sr-only"
							onChange={tambahFoto}
						/>
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
							{foto.map((f, i) => (
								<div
									key={f.url}
									className="group relative aspect-square overflow-hidden rounded-xl border border-border"
								>
									<picture>
										<img
											src={f.url}
											alt={`Foto bukti ${i + 1}`}
											className="h-full w-full object-cover"
										/>
									</picture>
									<button
										type="button"
										aria-label={`Hapus foto ${i + 1}`}
										onClick={() => hapusFoto(i)}
										className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur transition hover:bg-black"
									>
										<svg
											viewBox="0 0 24 24"
											className="h-4 w-4"
											fill="none"
											stroke="currentColor"
											strokeWidth="2"
											strokeLinecap="round"
										>
											<title>Hapus foto</title>
											<path d="M6 6l12 12M18 6L6 18" />
										</svg>
									</button>
								</div>
							))}
							{foto.length < MAKS_UPLOAD_FOTO && (
								<button
									type="button"
									onClick={() => inputFoto.current?.click()}
									className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 text-muted-foreground transition hover:border-foreground/30 hover:bg-muted/60 hover:text-foreground"
								>
									<span className="text-2xl leading-none">+</span>
									<span className="text-xs">Tambah foto</span>
								</button>
							)}
						</div>
						<p className="mt-3 text-xs text-muted-foreground">
							Maksimal {MAKS_UPLOAD_FOTO} foto, masing-masing hingga{' '}
							{MAKS_UPLOAD_MB} MB (JPG, PNG, WEBP).
						</p>
					</Bagian>

					{/* Pernyataan & kirim */}
					<div className="space-y-5 pt-2">
						<Label className="flex items-start gap-2.5 text-sm text-muted-foreground">
							<Input
								type="checkbox"
								required
								className="mt-0.5 h-4 w-4 rounded border-input bg-background accent-foreground dark:bg-input/30"
							/>
							<span>
								Saya menyatakan bahwa laporan ini benar dan dapat
								dipertanggungjawabkan.
							</span>
						</Label>

						{errorDetail && (
							<p
								role="alert"
								className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
							>
								{errorDetail}
							</p>
						)}

						<div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
							<Link
								href="/pengaduan"
								className="rounded-full border border-border px-7 py-3 text-center text-sm font-semibold text-foreground transition hover:bg-muted"
							>
								Batal
							</Link>
							<button
								type="submit"
								className="rounded-full bg-foreground px-8 py-3 text-sm font-semibold text-background transition hover:bg-foreground/90"
							>
								Kirim pengaduan
							</button>
						</div>
					</div>
				</form>
			</div>
		</div>
	)
}
