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
import { useRouter, useSearchParams } from 'next/navigation'
import {
	type ChangeEvent,
	type FormEvent,
	Suspense,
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
import { kecamatan } from '@/const/kecamatan'
import {
	KATEGORI_OPD_MAP,
	KATEGORI_PELAPORAN_ICON,
	type PengaduanKategori,
	SLA_STANDAR
} from '@/const/pengaduan'

const MAKS_UPLOAD_FOTO = 4
const MAKS_UPLOAD_MB = 5

const KLASIFIKASI_OPTIONS = [
	'PENGADUAN',
	'ASPIRASI',
	'PERMINTAAN INFORMASI'
] as const

type Klasifikasi = (typeof KLASIFIKASI_OPTIONS)[number]

type Foto = {
	file: File
	url: string
}

function PengaduanBaruContent() {
	const router = useRouter()
	const searchParams = useSearchParams()
	const submittedParam = searchParams.get('submitted') === 'true'

	const [klasifikasi, setKlasifikasi] = useState<Klasifikasi>('PENGADUAN')
	const [pilih, setPilih] = useState('Penerangan jalan')
	const [judul, setJudul] = useState('')
	const [deskripsi, setDeskripsi] = useState('')
	const [kecamatanPilih, setKecamatanPilih] = useState('Soreang')
	const [desa, setDesa] = useState('')
	const [alamat, setAlamat] = useState('')
	const [tanggalKejadian, setTanggalKejadian] = useState('2026-12-11')
	const [foto, setFoto] = useState<Foto[]>([])
	const [anonim, setAnonim] = useState(true)
	const [rahasia, setRahasia] = useState(false)
	const [pernyataan, setPernyataan] = useState(true)
	const [errorDetail, setErrorDetail] = useState('')
	const [uploaded, setUploaded] = useState(submittedParam)
	const inputFoto = useRef<HTMLInputElement>(null)

	useEffect(() => {
		setUploaded(submittedParam)
	}, [submittedParam])

	const slaInfo = SLA_STANDAR[pilih as PengaduanKategori] ?? {
		responsHari: 2,
		selesaiHari: 14
	}
	const opdTujuan = KATEGORI_OPD_MAP[pilih] ?? 'Diskominfo / OPD Terkait'

	function tambahFoto(e: ChangeEvent<HTMLInputElement>) {
		setErrorDetail('')
		const baru: Foto[] = []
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

	function onSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault()
		setErrorDetail('')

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
		if (!desa.trim() || !alamat.trim()) {
			setErrorDetail('Desa/kelurahan dan alamat lokasi wajib diisi.')
			return
		}
		if (!pernyataan) {
			setErrorDetail(
				'Centang pernyataan kebenaran laporan sebelum mengirim.'
			)
			return
		}

		// TODO: hubungkan ke backend nanti
		setUploaded(true)
		window.scrollTo({ top: 0, behavior: 'smooth' })
	}

	function resetForm() {
		for (const item of foto) {
			URL.revokeObjectURL(item.url)
		}
		setUploaded(false)
		setKlasifikasi('PENGADUAN')
		setPilih('Penerangan jalan')
		setJudul('')
		setDeskripsi('')
		setDesa('')
		setAlamat('')
		setFoto([])
		setErrorDetail('')
		router.replace('/pengaduan/baru')
	}

	if (uploaded) {
		const privacyLabel = anonim
			? 'Anonim (Identitas Disamarkan)'
			: rahasia
				? 'Rahasia (Hanya Petugas & OPD)'
				: 'Publik Terverifikasi'

		return (
			<div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-12 sm:px-8 lg:px-20">
				<div className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-md">
					<div className="bg-gov-emerald px-6 py-8 text-center text-white">
						<div className="mx-auto flex size-12 items-center justify-center rounded-full bg-white/20">
							<CheckCircle2 className="size-7" aria-hidden="true" />
						</div>
						<h1 className="mt-4 text-2xl font-bold tracking-tight">
							Pengaduan Resmi Berhasil Dikirim!
						</h1>
						<p className="mt-1.5 text-xs text-emerald-50">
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
								PGD-2610-0142
							</p>
							<p className="mt-1 text-xs text-muted-foreground">
								Simpan nomor tiket ini untuk melacak status penanganan kapan
								saja.
							</p>
						</div>

						<dl className="mt-6 divide-y divide-border text-xs sm:text-sm">
							<div className="flex items-center justify-between gap-4 py-3">
								<dt className="text-muted-foreground">
									Klasifikasi &amp; Kategori
								</dt>
								<dd className="font-semibold text-foreground">
									{klasifikasi === 'PENGADUAN' ? 'Pengaduan' : klasifikasi} ·{' '}
									{pilih}
								</dd>
							</div>
							<div className="flex items-center justify-between gap-4 py-3">
								<dt className="text-muted-foreground">OPD Tujuan Disposisi</dt>
								<dd className="font-semibold text-foreground">
									{opdTujuan} Kab. Bandung
								</dd>
							</div>
							<div className="flex items-center justify-between gap-4 py-3">
								<dt className="text-muted-foreground">Mode Privasi Pelapor</dt>
								<dd>
									<Badge variant="info">{privacyLabel}</Badge>
								</dd>
							</div>
							<div className="flex items-center justify-between gap-4 py-3">
								<dt className="text-muted-foreground">Estimasi Standar SLA</dt>
								<dd className="font-semibold text-gov-emerald">
									Respons {slaInfo.responsHari} Hari · Selesai{' '}
									{slaInfo.selesaiHari} Hari Kerja
								</dd>
							</div>
						</dl>

						<div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
							Tahap Selanjutnya: Petugas verifikator akan memeriksa kelengkapan
							laporan dalam maksimal {slaInfo.responsHari} hari kerja dan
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
								href="/pengaduan/PGD-2610-0142"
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
				Pilih klasifikasi laporan, lengkapi lokasi &amp; bukti foto, lalu kirim
				ke OPD terkait.
			</p>

			<div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.65fr_1fr]">
				{/* Main Tabbed Form Card */}
				<form
					onSubmit={onSubmit}
					noValidate
					className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
				>
					{/* Gov Navy Classification Bar */}
					<div className="bg-gov-navy p-5 text-white">
						<p className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
							KLASIFIKASI LAPORAN · TERINTEGRASI SP4N-LAPOR!
						</p>
						<div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
							{KLASIFIKASI_OPTIONS.map((opt) => {
								const active = klasifikasi === opt
								return (
									<button
										key={opt}
										type="button"
										onClick={() => setKlasifikasi(opt)}
										aria-pressed={active}
										className={`rounded-lg px-3 py-2 text-xs font-bold tracking-wide transition-colors ${
											active
												? 'bg-primary text-white shadow-xs'
												: 'bg-white/10 text-slate-200 hover:bg-white/20'
										}`}
									>
										{opt}
									</button>
								)
							})}
						</div>
					</div>

					<div className="space-y-5 p-6">
						{/* 1. Kategori */}
						<div>
							<p className="text-xs font-bold text-foreground">
								1. Pilih Kategori Fasilitas Umum *
							</p>
							<div className="mt-2.5 flex flex-wrap gap-2">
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
												<path d={k.ikon} />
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
								maxLength={100}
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
								>
									<SelectTrigger
										id="kecamatan"
										className="mt-1.5 h-10 w-full bg-background"
									>
										<SelectValue placeholder="Pilih kecamatan" />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											{kecamatan.map((item) => (
												<SelectItem key={item.value} value={item.label}>
													{item.label}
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
								<Input
									id="desa"
									type="text"
									value={desa}
									onChange={(e) => setDesa(e.target.value)}
									required
									placeholder="Contoh: Pamekaran"
									className="mt-1.5 h-10 bg-background"
								/>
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
									accept="image/*"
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
							<div className="grid gap-3 sm:grid-cols-2">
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
										<strong className="block text-foreground">Anonim</strong>
										<span className="text-muted-foreground">
											Sembunyikan nama di publik
										</span>
									</span>
								</label>

								<label
									htmlFor="mode-rahasia"
									className="flex cursor-pointer items-start gap-2.5 text-xs"
								>
									<Checkbox
										id="mode-rahasia"
										checked={rahasia}
										onCheckedChange={(v) => setRahasia(Boolean(v))}
										className="mt-0.5"
									/>
									<span>
										<strong className="block text-foreground">Rahasia</strong>
										<span className="text-muted-foreground">
											Hanya petugas &amp; OPD
										</span>
									</span>
								</label>
							</div>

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
							<Button type="submit" size="lg">
								Kirim Pengaduan Resmi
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
							{pilih} · {opdTujuan}
						</h2>

						<div className="mt-4 grid grid-cols-2 gap-3">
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
								• Mode Rahasia membatasi akses isi laporan khusus untuk
								verifikator &amp; OPD.
							</li>
							<li>
								• Data pribadi hanya untuk validasi akun warga dan tidak
								dipublikasikan.
							</li>
						</ul>
					</div>

					<a
						href="tel:112"
						className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/80 p-4 transition-colors hover:bg-red-100/70 dark:border-red-900/60 dark:bg-red-950/30"
					>
						<span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gov-red text-xs font-bold text-white">
							<PhoneCall className="size-4" aria-hidden="true" />
						</span>
						<div>
							<p className="text-xs font-bold text-red-900 dark:text-red-200">
								Darurat Membahayakan Nyawa? Hubungi Bandung Siaga 112
							</p>
							<p className="mt-0.5 text-[11px] text-red-700 dark:text-red-300">
								Aktif 24 jam, bebas pulsa untuk kejadian gawat darurat.
							</p>
						</div>
					</a>
				</aside>
			</div>
		</div>
	)
}

export default function PengaduanBaruPage() {
	return (
		<Suspense fallback={null}>
			<PengaduanBaruContent />
		</Suspense>
	)
}
