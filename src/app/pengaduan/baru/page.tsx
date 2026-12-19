'use client'

import {
	ArrowRight,
	Camera,
	CheckCircle2,
	PhoneCall,
	Printer,
	ShieldCheck,
	X
} from 'lucide-react'
import Link from 'next/link'
import {
	type ChangeEvent,
	type FormEvent,
	useEffect,
	useRef,
	useState
} from 'react'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { hariIniYmd } from '@/lib/format-waktu'
import type { CreateComplaintResult } from '@/schemas/pengaduan.schema'
import {
	ALLOWED_MIME_TO_EXT,
	MAX_FILE_SIZE_BYTES,
	MAX_FILES
} from '@/schemas/upload.schema'
import { createComplaint } from '@/server/pengaduan'
import {
	getKategoriList,
	getKecamatanList,
	getKelurahanByKecamatan,
	type KategoriOption,
	type KecamatanOption,
	type KelurahanOption
} from '@/server/referensi'
import { createComplaintSignedUploadUrls } from '@/server/upload'

const MAKS_UPLOAD_FOTO = MAX_FILES
const MAKS_UPLOAD_MB = MAX_FILE_SIZE_BYTES / (1024 * 1024)
const OPD_BELUM_DITENTUKAN = 'Ditentukan petugas saat verifikasi'

type Foto = {
	file: File
	url: string
}

export default function PengaduanBaruPage() {
	const [kategoriList, setKategoriList] = useState<KategoriOption[]>([])
	const [kecamatanList, setKecamatanList] = useState<KecamatanOption[]>([])
	const [kelurahanList, setKelurahanList] = useState<KelurahanOption[]>([])
	const [pilih, setPilih] = useState('')
	const [judul, setJudul] = useState('')
	const [deskripsi, setDeskripsi] = useState('')
	const [kecamatanPilih, setKecamatanPilih] = useState('')
	const [desa, setDesa] = useState('')
	const [alamat, setAlamat] = useState('')
	const [tanggalKejadian, setTanggalKejadian] = useState('')
	const [hariIni, setHariIni] = useState('')
	const [foto, setFoto] = useState<Foto[]>([])
	const [anonim, setAnonim] = useState(true)
	const [pernyataan, setPernyataan] = useState(true)
	const [errorDetail, setErrorDetail] = useState('')
	const [submitting, setSubmitting] = useState(false)
	const [hasil, setHasil] = useState<CreateComplaintResult | null>(null)
	const inputFoto = useRef<HTMLInputElement>(null)

	useEffect(() => {
		const today = hariIniYmd()
		setHariIni(today)
		setTanggalKejadian(today)
	}, [])

	useEffect(() => {
		let cancelled = false
		Promise.all([getKategoriList(), getKecamatanList()]).then(
			([kategoriRes, kecamatanRes]) => {
				if (cancelled) return
				if (!kategoriRes.success || !kecamatanRes.success) {
					setErrorDetail(
						!kategoriRes.success
							? kategoriRes.error
							: !kecamatanRes.success
								? kecamatanRes.error
								: ''
					)
					return
				}
				setKategoriList(kategoriRes.data)
				setKecamatanList(kecamatanRes.data)
				const dariUrl = new URLSearchParams(window.location.search).get(
					'kategori'
				)
				const awal =
					kategoriRes.data.find((k) => k.id === dariUrl) ?? kategoriRes.data[0]
				if (awal) setPilih(awal.id)
			}
		)
		return () => {
			cancelled = true
		}
	}, [])

	useEffect(() => {
		setDesa('')
		setKelurahanList([])
		if (!kecamatanPilih) return
		let cancelled = false
		getKelurahanByKecamatan(kecamatanPilih).then((res) => {
			if (cancelled) return
			if (res.success) {
				setKelurahanList(res.data)
			} else {
				setErrorDetail(res.error)
			}
		})
		return () => {
			cancelled = true
		}
	}, [kecamatanPilih])

	const kategoriAktif = kategoriList.find((k) => k.id === pilih) ?? null
	const slaInfo = {
		responsHari: kategoriAktif?.slaResponsHari ?? '-',
		selesaiHari: kategoriAktif?.slaSelesaiHari ?? '-'
	}
	const opdTujuan = kategoriAktif?.defaultOpd ?? OPD_BELUM_DITENTUKAN

	function tambahFoto(e: ChangeEvent<HTMLInputElement>) {
		setErrorDetail('')
		const baru: Foto[] = []
		for (const file of Array.from(e.target.files || [])) {
			if (!(file.type in ALLOWED_MIME_TO_EXT)) {
				setErrorDetail('Format foto harus JPG, PNG, atau WEBP.')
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
			for (const extra of gabung.slice(MAKS_UPLOAD_FOTO)) {
				URL.revokeObjectURL(extra.url)
			}
		}
		setFoto(gabung.slice(0, MAKS_UPLOAD_FOTO))
		e.target.value = ''
	}

	function hapusFoto(i: number) {
		URL.revokeObjectURL(foto[i].url)
		setFoto((prev) => prev.filter((_, idx) => idx !== i))
	}

	async function unggahFoto(): Promise<string[]> {
		if (foto.length === 0) return []
		const signed = await createComplaintSignedUploadUrls(
			foto.map((f) => ({
				name: crypto.randomUUID(),
				type: f.file.type,
				size: f.file.size
			}))
		)
		if (!signed.success) throw new Error(signed.error)

		return Promise.all(
			signed.data.map(async (item, i) => {
				const body = new FormData()
				body.append('cacheControl', '3600')
				body.append('', foto[i].file)
				const res = await fetch(item.signedUrl, { method: 'PUT', body })
				if (!res.ok) {
					throw new Error(`Gagal mengunggah foto bukti ${i + 1}`)
				}
				return item.publicUrl
			})
		)
	}

	async function onSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault()
		setErrorDetail('')
		if (submitting) return

		if (!pilih) {
			setErrorDetail('Pilih kategori fasilitas terlebih dahulu.')
			return
		}
		if (!judul.trim()) {
			setErrorDetail('Judul pengaduan wajib diisi.')
			return
		}
		if (deskripsi.trim().length < 20) {
			setErrorDetail('Uraian & kronologi masalah minimal 20 karakter.')
			return
		}
		if (!kecamatanPilih || !desa || !alamat.trim()) {
			setErrorDetail('Desa/kelurahan dan alamat lokasi wajib diisi.')
			return
		}
		if (!pernyataan) {
			setErrorDetail(
				'Centang pernyataan kebenaran laporan sebelum mengirim.'
			)
			return
		}

		setSubmitting(true)
		try {
			const attachmentUrls = await unggahFoto()
			const res = await createComplaint({
				categoryId: pilih,
				title: judul,
				description: deskripsi,
				districtId: kecamatanPilih,
				subDistrictId: desa,
				address: alamat,
				incidentDate: tanggalKejadian,
				attachmentUrls,
				isAnonymous: anonim,
				agreeStatement: pernyataan
			})
			if (!res.success) {
				setErrorDetail(res.error)
				return
			}
			setHasil(res.data)
			window.scrollTo({ top: 0, behavior: 'smooth' })
		} catch (err: unknown) {
			setErrorDetail(
				err instanceof Error ? err.message : 'Gagal mengirim pengaduan.'
			)
		} finally {
			setSubmitting(false)
		}
	}

	function resetForm() {
		for (const item of foto) {
			URL.revokeObjectURL(item.url)
		}
		setHasil(null)
		setJudul('')
		setDeskripsi('')
		setDesa('')
		setAlamat('')
		setFoto([])
		setErrorDetail('')
	}

	if (hasil) {
		const privacyLabel = hasil.anonim
			? 'Anonim (Identitas Disamarkan)'
			: 'Publik Terverifikasi'

		return (
			<div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-12 sm:px-8 lg:px-20">
				<div className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-md">
					<div className="bg-gov-navy px-6 py-8 text-center text-white">
						<div className="mx-auto flex size-12 items-center justify-center rounded-full bg-white/15">
							<CheckCircle2 className="size-7" aria-hidden="true" />
						</div>
						<h1 className="mt-4 text-2xl font-bold tracking-tight">
							Pengaduan Resmi Berhasil Dikirim!
						</h1>
						<p className="mt-1.5 text-xs text-slate-300">
							Laporan Anda telah tercatat di sistem Pemerintah Kabupaten Bandung
							dan siap diverifikasi petugas.
						</p>
					</div>

					<div className="p-6 sm:p-8">
						<div className="rounded-xl border border-border bg-muted/40 p-5 text-center">
							<p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
								NOMOR TIKET PELACAKAN RESMI
							</p>
							<p className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-gov-navy dark:text-foreground">
								{hasil.id}
							</p>
							<p className="mt-1 text-xs text-muted-foreground">
								Simpan nomor tiket ini untuk melacak status penanganan kapan
								saja.
							</p>
						</div>

						<dl className="mt-6 divide-y divide-border text-xs sm:text-sm">
							<div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
								<dt className="text-muted-foreground">Kategori</dt>
								<dd className="font-semibold text-foreground">
									{hasil.kategori}
								</dd>
							</div>
							<div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
								<dt className="text-muted-foreground">OPD Tujuan Disposisi</dt>
								<dd className="font-semibold text-foreground">
									{hasil.opdTujuan
										? `${hasil.opdTujuan} Kab. Bandung`
										: OPD_BELUM_DITENTUKAN}
								</dd>
							</div>
							<div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
								<dt className="text-muted-foreground">Mode Privasi Pelapor</dt>
								<dd>
									<Badge variant="tint">{privacyLabel}</Badge>
								</dd>
							</div>
							<div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
								<dt className="text-muted-foreground">Estimasi Standar SLA</dt>
								<dd className="font-semibold text-primary">
									Respons {hasil.slaResponsHari} Hari · Selesai{' '}
									{hasil.slaSelesaiHari} Hari Kerja
								</dd>
							</div>
						</dl>

						<div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
							Tahap Selanjutnya: Petugas verifikator akan memeriksa kelengkapan
							laporan dalam maksimal {hasil.slaResponsHari} hari kerja dan
							mengirimkan notifikasi pembaruan ke email &amp; WhatsApp Anda.
						</div>

						<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
							<Button
								type="button"
								variant="outline"
								onClick={() => window.print()}
							>
								<Printer className="size-4" aria-hidden="true" />
								Unduh Bukti PDF
							</Button>
							<Link
								href="/pengaduan"
								className={buttonVariants({ variant: 'outline' })}
							>
								Lihat Pengaduan Saya
							</Link>
							<Link
								href={`/pengaduan/${hasil.id}`}
								className={buttonVariants()}
							>
								Pantau Detail Tiket
								<ArrowRight className="size-4" aria-hidden="true" />
							</Link>
						</div>

						<button
							type="button"
							onClick={resetForm}
							className="mt-4 block w-full text-center text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
						>
							Buat pengaduan lain
						</button>
					</div>
				</div>
			</div>
		)
	}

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
				<Link href="/pengaduan" className="hover:text-foreground">
					Pengaduan Saya
				</Link>
				<span aria-hidden="true">/</span>
				<span className="font-medium text-foreground">Buat Pengaduan Baru</span>
			</nav>

			<h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
				Sampaikan Pengaduan Fasilitas Umum
			</h1>
			<p className="mt-1.5 text-sm text-muted-foreground">
				Pilih kategori fasilitas, lengkapi lokasi &amp; bukti foto, lalu kirim ke
				OPD terkait.
			</p>

			<div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.65fr_1fr]">
				{/* Main Form Card */}
				<form
					onSubmit={onSubmit}
					noValidate
					className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
				>
					<div className="space-y-5 p-6">
						{/* 1. Kategori */}
						<div>
							<p className="text-xs font-bold text-foreground">
								1. Pilih Kategori Fasilitas Umum *
							</p>
							<div className="mt-2.5 flex flex-wrap gap-2">
								{kategoriList.length === 0 && (
									<p className="text-xs text-muted-foreground">
										Memuat kategori...
									</p>
								)}
								{kategoriList.map((k) => {
									const aktif = pilih === k.id
									return (
										<button
											key={k.id}
											type="button"
											onClick={() => {
												setPilih(k.id)
												setErrorDetail('')
											}}
											aria-pressed={aktif}
											className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
												aktif
													? 'border-primary bg-accent text-primary'
													: 'border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground'
											}`}
										>
											<svg
												viewBox="0 0 24 24"
												className="size-3.5 shrink-0"
												fill="none"
												stroke="currentColor"
												strokeWidth="2"
												strokeLinecap="round"
												strokeLinejoin="round"
												aria-hidden="true"
											>
												<title>{k.nama}</title>
												{k.ikon && <path d={k.ikon} />}
											</svg>
											<span>{k.nama}</span>
										</button>
									)
								})}
							</div>
						</div>

						{/* 2. Judul */}
						<div>
							<Label htmlFor="judul" className="text-xs font-bold">
								2. Judul Pengaduan *
							</Label>
							<Input
								id="judul"
								type="text"
								value={judul}
								onChange={(e) => setJudul(e.target.value)}
								required
								maxLength={200}
								placeholder="Contoh: Lampu penerangan jalan padam di Jl. Raya Soreang"
								className="mt-1.5 h-10 bg-background"
							/>
						</div>

						{/* 3. Uraian */}
						<div>
							<div className="flex items-center justify-between">
								<Label htmlFor="deskripsi" className="text-xs font-bold">
									3. Uraian &amp; Kronologi *
								</Label>
								<span className="text-[11px] text-muted-foreground">
									{deskripsi.length}/1000
								</span>
							</div>
							<Textarea
								id="deskripsi"
								required
								minLength={20}
								maxLength={1000}
								rows={4}
								value={deskripsi}
								onChange={(e) => setDeskripsi(e.target.value)}
								placeholder="Jelaskan kronologi kejadian, sejak kapan berlangsung, dan dampaknya bagi warga sekitar."
								className="mt-1.5 bg-background"
							/>
						</div>

						{/* 4. Lokasi */}
						<div className="grid gap-4 sm:grid-cols-2">
							<div>
								<Label htmlFor="kecamatan" className="text-xs font-bold">
									Kecamatan *
								</Label>
								<Select
									value={kecamatanPilih}
									onValueChange={(val) => {
										if (val) setKecamatanPilih(val)
									}}
									items={kecamatanList.map((item) => ({
										value: item.id,
										label: item.nama
									}))}
								>
									<SelectTrigger
										id="kecamatan"
										className="mt-1.5 h-10 w-full bg-background"
									>
										<SelectValue placeholder="Pilih kecamatan" />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{kecamatanList.map((item) => (
												<SelectItem key={item.id} value={item.id}>
													{item.nama}
												</SelectItem>
											))}
										</SelectGroup>
									</SelectContent>
								</Select>
							</div>

							<div>
								<Label htmlFor="desa" className="text-xs font-bold">
									Desa / Kelurahan *
								</Label>
								<Select
									value={desa}
									onValueChange={(val) => {
										if (val) setDesa(val)
									}}
									items={kelurahanList.map((item) => ({
										value: item.id,
										label: item.nama
									}))}
									disabled={!kecamatanPilih || kelurahanList.length === 0}
								>
									<SelectTrigger
										id="desa"
										className="mt-1.5 h-10 w-full bg-background"
									>
										<SelectValue
											placeholder={
												!kecamatanPilih
													? 'Pilih kecamatan dahulu'
													: kelurahanList.length === 0
														? 'Data desa/kelurahan belum tersedia'
														: 'Pilih desa/kelurahan'
											}
										/>
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{kelurahanList.map((item) => (
												<SelectItem key={item.id} value={item.id}>
													{item.nama}
												</SelectItem>
											))}
										</SelectGroup>
									</SelectContent>
								</Select>
							</div>
						</div>

						<div>
							<Label htmlFor="alamat" className="text-xs font-bold">
								Alamat / Patokan Lokasi *
							</Label>
							<Input
								id="alamat"
								type="text"
								value={alamat}
								onChange={(e) => setAlamat(e.target.value)}
								required
								placeholder="Contoh: Jl. Raya Soreang depan Kantor Pos"
								className="mt-1.5 h-10 bg-background"
							/>
						</div>

						{/* Tanggal & Foto */}
						<div className="grid gap-4 sm:grid-cols-2">
							<div>
								<Label htmlFor="tanggal" className="text-xs font-bold">
									Tanggal Kejadian *
								</Label>
								<Input
									id="tanggal"
									type="date"
									value={tanggalKejadian}
									onChange={(e) => setTanggalKejadian(e.target.value)}
									max={hariIni || undefined}
									required
									className="mt-1.5 h-10 bg-background"
								/>
							</div>

							<div>
								<Label className="text-xs font-bold">
									Lampiran Foto Bukti ({foto.length}/{MAKS_UPLOAD_FOTO} · Maks.{' '}
									{MAKS_UPLOAD_MB} MB)
								</Label>
								<input
									ref={inputFoto}
									type="file"
									accept={Object.keys(ALLOWED_MIME_TO_EXT).join(',')}
									multiple
									className="sr-only"
									onChange={tambahFoto}
								/>
								<div className="mt-1.5 flex h-10 items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-xs">
									<span className="inline-flex items-center gap-1.5 truncate text-muted-foreground">
										<Camera className="size-3.5 shrink-0" aria-hidden="true" />
										{foto.length > 0
											? `${foto.length} foto terlampir`
											: 'JPG, PNG, WEBP'}
									</span>
									<button
										type="button"
										disabled={foto.length >= MAKS_UPLOAD_FOTO}
										onClick={() => inputFoto.current?.click()}
										className="shrink-0 font-semibold text-primary hover:underline disabled:opacity-40"
									>
										+ Tambah Foto
									</button>
								</div>
							</div>
						</div>

						{foto.length > 0 && (
							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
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
											className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur transition hover:bg-black"
										>
											<X className="size-4" aria-hidden="true" />
										</button>
									</div>
								))}
							</div>
						)}

						{/* Privacy & Pernyataan */}
						<div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
							<label
								htmlFor="mode-anonim"
								className="flex cursor-pointer items-start gap-2.5 text-xs"
							>
								<Checkbox
									id="mode-anonim"
									checked={anonim}
									onCheckedChange={(v) => setAnonim(Boolean(v))}
									className="mt-0.5"
								/>
								<span>
									<strong className="block text-foreground">Mode Anonim</strong>
									<span className="text-muted-foreground">
										Sembunyikan nama dan NIK Anda di halaman publik
									</span>
								</span>
							</label>

							<label
								htmlFor="pernyataan-kebenaran"
								className="flex cursor-pointer items-start gap-2.5 border-t border-border pt-3 text-xs text-muted-foreground"
							>
								<Checkbox
									id="pernyataan-kebenaran"
									checked={pernyataan}
									onCheckedChange={(v) => setPernyataan(Boolean(v))}
									className="mt-0.5"
								/>
								<span>
									Saya menyatakan bahwa laporan ini benar dan dapat
									dipertanggungjawabkan.
								</span>
							</label>
						</div>

						{errorDetail && (
							<p
								role="alert"
								className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
							>
								{errorDetail}
							</p>
						)}

						<div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
							<Link
								href="/pengaduan"
								className={buttonVariants({ variant: 'outline' })}
							>
								Batal
							</Link>
							<Button type="submit" size="lg" disabled={submitting}>
								{submitting ? 'Mengirim...' : 'Kirim Pengaduan Resmi'}
								<ArrowRight className="size-4" aria-hidden="true" />
							</Button>
						</div>
					</div>
				</form>

				{/* Right Info Sidebar */}
				<aside className="space-y-4">
					<div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 dark:border-blue-900/60 dark:bg-blue-950/30">
						<p className="text-[11px] font-bold uppercase tracking-wider text-primary">
							ESTIMASI SLA &amp; DISPOSISI OTOMATIS
						</p>
						<h2 className="mt-2 text-base font-bold text-foreground">
							{kategoriAktif?.nama ?? '-'} · {opdTujuan}
						</h2>

						<div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
							<div className="rounded-xl border border-border bg-card p-3.5">
								<p className="text-lg font-bold text-foreground">
									{slaInfo.responsHari} Hari Kerja
								</p>
								<p className="mt-0.5 text-[11px] text-muted-foreground">
									Batas Respons
								</p>
							</div>
							<div className="rounded-xl border border-border bg-card p-3.5">
								<p className="text-lg font-bold text-foreground">
									{slaInfo.selesaiHari} Hari Kerja
								</p>
								<p className="mt-0.5 text-[11px] text-muted-foreground">
									Target Selesai
								</p>
							</div>
						</div>

						<p className="mt-3.5 text-xs leading-relaxed text-muted-foreground">
							Sisa waktu SLA dipantau otomatis oleh petugas dan ditampilkan
							secara transparan pada detail tiket.
						</p>
					</div>

					<div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
						<div className="flex items-center gap-2 text-sm font-bold text-foreground">
							<ShieldCheck
								className="size-4 text-primary"
								aria-hidden="true"
							/>
							<h2>Perlindungan Identitas Pelapor</h2>
						</div>
						<ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted-foreground">
							<li>
								• Mode Anonim menyamarkan nama &amp; NIK pada feed publik.
							</li>
							<li>
								• Data pribadi hanya untuk validasi akun warga dan tidak
								dipublikasikan.
							</li>
						</ul>
					</div>

					<a
						href="tel:112"
						className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs transition-colors hover:bg-muted/60"
					>
						<span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gov-navy text-xs font-bold text-white">
							<PhoneCall className="size-4" aria-hidden="true" />
						</span>
						<div>
							<p className="text-xs font-bold text-foreground">
								Darurat Membahayakan Nyawa? Hubungi Bandung Siaga 112
							</p>
							<p className="mt-0.5 text-[11px] text-muted-foreground">
								Aktif 24 jam, bebas pulsa untuk kejadian gawat darurat.
							</p>
						</div>
					</a>
				</aside>
			</div>
		</div>
	)
}
