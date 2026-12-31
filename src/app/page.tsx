import {
	ArrowRight,
	Building2,
	CheckCircle2,
	FileText,
	Globe,
	MapPin,
	PhoneCall,
	ShieldCheck
} from 'lucide-react'
import Link from 'next/link'

import {
	QuickTicketTracker,
	RegionalMapAndFeed
} from '@/components/home-interactive'
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger
} from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { getKategoriList } from '@/server/referensi'
import { getPublicMap, getPublicStats } from '@/server/pengaduan'

export const dynamic = 'force-dynamic'

const kanalResmi = [
	{
		badge: 'DARURAT 24 JAM',
		variant: 'navy' as const,
		judul: 'Call Center 112',
		isi: 'Layanan bebas pulsa untuk kejadian darurat di wilayah Kab. Bandung.',
		href: 'tel:112',
		icon: PhoneCall
	},
	{
		badge: 'KANAL NASIONAL',
		variant: 'secondary' as const,
		judul: 'Terhubung SP4N-LAPOR!',
		isi: 'Eskalasi laporan lintas instansi ke portal nasional lapor.go.id.',
		href: '#informasi-publik',
		icon: Globe
	},
	{
		badge: 'UU NO. 14/2008 KIP',
		variant: 'tint' as const,
		judul: 'PPID Kab. Bandung',
		isi: 'Akses informasi berkala, serta merta, dan setiap saat bagi publik.',
		href: '#informasi-publik',
		icon: FileText
	},
	{
		badge: 'TRANSPARANSI',
		variant: 'secondary' as const,
		judul: 'Peta Pengaduan Wilayah',
		isi: 'Pantau sebaran perbaikan fasilitas umum di seluruh kecamatan.',
		href: '#peta',
		icon: MapPin
	}
]

const alur = [
	{
		no: '01',
		judul: 'Daftar & Masuk',
		isi: 'Buat akun dengan NIK dan email sekali saja agar semua laporan terdokumentasi.'
	},
	{
		no: '02',
		judul: 'Isi Formulir',
		isi: 'Pilih kategori fasilitas, tulis keluhan, tandai lokasi, dan unggah foto bukti.'
	},
	{
		no: '03',
		judul: 'Verifikasi Petugas',
		isi: 'Petugas memeriksa kelengkapan dan kebenaran laporan sebelum disposisi.'
	},
	{
		no: '04',
		judul: 'Disposisi ke OPD',
		isi: 'Laporan valid dikirim ke perangkat daerah berwenang lengkap dengan SLA.'
	},
	{
		no: '05',
		judul: 'Pantau Selesai',
		isi: 'Pantau perubahan status real-time dan terima tanggapan resmi OPD.',
		highlight: true
	}
]

const faq = [
	{
		q: 'Siapa yang dapat membuat pengaduan?',
		a: 'Setiap warga yang telah mendaftar dan masuk ke akun. Pendaftaran gratis dan hanya membutuhkan NIK, email, dan nomor ponsel aktif.'
	},
	{
		q: 'Pengaduan apa saja yang dapat disampaikan?',
		a: 'Pengaduan seputar fasilitas umum di wilayah Kabupaten Bandung, seperti jalan, penerangan, drainase, taman, halte, dan fasilitas layanan publik lainnya.'
	},
	{
		q: 'Berapa lama pengaduan saya ditindaklanjuti?',
		a: 'Setiap kategori memiliki batas waktu respons dan penyelesaian (SLA). Anda dapat memantau sisa waktunya langsung pada halaman detail pengaduan.'
	},
	{
		q: 'Bagaimana saya tahu status pengaduan saya?',
		a: 'Buka menu Pengaduan Saya atau gunakan kolom Lacak Pengaduan. Status berubah dari Diterima, Diverifikasi, Diproses, hingga Selesai, lengkap dengan tanggapan petugas.'
	},
	{
		q: 'Apakah identitas saya aman dengan mode Anonim?',
		a: 'Data pribadi hanya digunakan untuk verifikasi internal petugas sesuai UU KIP dan tidak ditampilkan kepada publik.'
	}
]

const informasiKip = [
	{
		tag: 'BERKALA',
		variant: 'tint' as const,
		judul: 'Informasi Berkala',
		isi: 'Laporan kinerja OPD, realisasi SLA triwulan, dan ringkasan anggaran fasilitas umum.',
		cta: 'Lihat dokumen →',
		href: '/pengaduan'
	},
	{
		tag: 'SERTA MERTA',
		variant: 'secondary' as const,
		judul: 'Informasi Serta Merta',
		isi: 'Peringatan dini banjir, penutupan jalan darurat, dan gangguan utilitas vital.',
		cta: 'Pantau info →',
		href: '#peta'
	},
	{
		tag: 'SETIAP SAAT',
		variant: 'tint' as const,
		judul: 'Informasi Setiap Saat',
		isi: 'Daftar pengaduan publik terverifikasi, SOP disposisi, dan regulasi layanan.',
		cta: 'Akses arsip →',
		href: '/pengaduan'
	}
]

const siaranGpr = [
	{
		tanggal: '10 Des 2026 · Dinas PUTR',
		judul: 'Percepatan Perbaikan 18 Ruas Jalan Strategis Soreang–Banjaran Rampung Q4'
	},
	{
		tanggal: '08 Des 2026 · Diskominfo',
		judul: 'Integrasi LaporCepat dengan SP4N-LAPOR! Percepat Disposisi Lintas OPD'
	},
	{
		tanggal: '05 Des 2026 · BPBD Kab. Bandung',
		judul: 'Kesiapsiagaan Drainase & Kanal Laporan Genangan Musim Hujan'
	}
]

export default async function Home() {
	const [statsRes, kategoriRes, petaRes] = await Promise.all([
		getPublicStats(),
		getKategoriList(),
		getPublicMap()
	])
	const stats = statsRes.success ? statsRes.data : null
	const kategori = kategoriRes.success ? kategoriRes.data : []
	const peta = petaRes.success ? petaRes.data : []
	const totalDitangani = stats
		? stats.totalDitangani.toLocaleString('id-ID')
		: '-'
	const counterDigits = totalDitangani.split('')
	const kecamatanLabel = stats ? `${stats.totalKecamatan} Kecamatan` : 'Kecamatan'

	return (
		<div className="flex flex-col">
			{/* Band 1: Hero Banner */}
			<section className="relative overflow-hidden bg-gradient-to-br from-[#0B2245] via-[#0F2C59] to-[#0B2245] pb-16 pt-8 text-white sm:pb-24 sm:pt-16">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl"
				/>
				<svg
					viewBox="0 0 1440 120"
					preserveAspectRatio="none"
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full fill-white/[0.04]"
				>
					<title>Siluet pegunungan Kabupaten Bandung</title>
					<path d="M0 120V82L180 34L360 72L560 22L790 68L1020 18L1240 58L1440 28V120H0Z" />
				</svg>

				<div className="relative mx-auto grid max-w-[1440px] items-center gap-10 px-4 sm:px-8 lg:grid-cols-[1.2fr_0.95fr] lg:px-20">
					{/* Hero Left */}
					<div className="flex flex-col items-start gap-5">
						<span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-blue-100">
							<span
								aria-hidden="true"
								className="size-2 rounded-full bg-blue-400"
							/>
							Layanan Resmi Pemkab Bandung · Terintegrasi SP4N-LAPOR!
						</span>

						<h1 className="text-[clamp(1.75rem,1.25rem+2.5vw,3rem)] font-bold leading-[1.14] tracking-tight">
							Laporkan Fasilitas Umum Bermasalah, Pantau Hingga Tuntas.
						</h1>

						<p className="max-w-xl text-base leading-relaxed text-slate-300">
							Portal satu pintu warga Kabupaten Bandung untuk menyampaikan
							keluhan infrastruktur, memantau disposisi OPD secara terbuka, dan
							memastikan penanganan sesuai SLA.
						</p>

						<div className="flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
							<Link
								href="/pengaduan/baru"
								className={buttonVariants({
									variant: 'inverse',
									size: 'lg',
									className: 'w-full justify-center sm:w-auto'
								})}
							>
								Buat Pengaduan Sekarang
								<ArrowRight className="size-4" aria-hidden="true" />
							</Link>
							<Link
								href="#alur"
								className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/20 sm:w-auto"
							>
								Pelajari Alur &amp; SLA
							</Link>
						</div>

						<div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-300">
							<span className="inline-flex items-center gap-1.5">
								<CheckCircle2
									className="size-3.5 text-blue-300"
									aria-hidden="true"
								/>
								Gratis &amp; Resmi
							</span>
							<span className="inline-flex items-center gap-1.5">
								<CheckCircle2
									className="size-3.5 text-blue-300"
									aria-hidden="true"
								/>
								{kecamatanLabel} Terlayani
							</span>
							<span className="inline-flex items-center gap-1.5">
								<CheckCircle2
									className="size-3.5 text-blue-300"
									aria-hidden="true"
								/>
								Transparan &amp; Terukur SLA
							</span>
						</div>
					</div>

					{/* Hero Right: Live Accountability Card */}
					<div className="rounded-2xl border border-white/15 bg-white/[0.06] p-6 shadow-2xl backdrop-blur-md">
						<div className="flex items-center justify-between gap-2">
							<p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
								KINERJA PENANGANAN KAB. BANDUNG
							</p>
							<span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-200">
								<span
									aria-hidden="true"
									className="size-1.5 rounded-full bg-blue-400"
								/>
								Data Terbuka
							</span>
						</div>

						<div className="mt-5 flex flex-wrap items-center gap-4">
							<span className="sr-only">{totalDitangani}</span>
							<div
								aria-hidden="true"
								className="flex items-center gap-1.5"
							>
								{counterDigits.map((digit, index) =>
									digit === '.' || digit === '-' ? (
										<span
											key={`sep-${index.toString()}`}
											className="px-0.5 text-xl font-bold text-slate-400"
										>
											.
										</span>
									) : (
										<span
											key={`digit-${index.toString()}`}
											className="flex h-9 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#091A36] text-lg font-bold tabular-nums text-white sm:h-11 sm:w-9 sm:text-2xl"
										>
											{digit}
										</span>
									)
								)}
							</div>
							<p className="text-xs leading-snug text-slate-300">
								Pengaduan Warga
								<br />
								Telah Ditangani
							</p>
						</div>

						<div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
							<div className="rounded-xl border border-white/10 bg-[#091A36]/75 p-3.5">
								<p className="text-xl font-bold text-white">
									{stats?.persenSesuaiSla != null
										? `${stats.persenSesuaiSla}%`
										: '-'}
								</p>
								<p className="mt-1 text-[11px] text-slate-300">Sesuai SLA</p>
							</div>
							<div className="rounded-xl border border-white/10 bg-[#091A36]/75 p-3.5">
								<p className="text-xl font-bold text-white">
									{stats?.rataRataResponsHari != null
										? `${stats.rataRataResponsHari.toLocaleString('id-ID')} hari`
										: '-'}
								</p>
								<p className="mt-1 text-[11px] text-slate-300">
									Rata-rata Respons
								</p>
							</div>
							<div className="rounded-xl border border-white/10 bg-[#091A36]/75 p-3.5">
								<p className="text-xl font-bold text-white">
									{stats ? stats.kecamatanAktif : '-'}
								</p>
								<p className="mt-1 text-[11px] text-slate-300">
									Kecamatan Aktif
								</p>
							</div>
						</div>

						<p className="mt-5 border-t border-white/10 pt-3.5 text-[11px] text-slate-400">
							Dikelola &amp; Terintegrasi: Diskominfo Kab. Bandung · SP4N-LAPOR!
							· BSrE
						</p>
					</div>
				</div>
			</section>

			{/* Overlapping Quick Ticket Tracker */}
			<div className="mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-20">
				<QuickTicketTracker />
			</div>

			{/* Peta Sebaran & Laporan Publik */}
			<RegionalMapAndFeed peta={peta} />

			{/* Official Channels Strip */}
			<section className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-12 sm:px-8 lg:px-20">
				<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
					<h2 className="text-base font-bold text-foreground">
						Kanal Resmi &amp; Layanan Informasi Kabupaten Bandung
					</h2>
					<p className="text-xs text-muted-foreground">
						Sesuai standar layanan publik &amp; UU No. 14/2008 KIP
					</p>
				</div>

				<div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{kanalResmi.map((item) => {
						const Icon = item.icon
						return (
							<a
								key={item.judul}
								href={item.href}
								className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-primary/40 hover:shadow-md"
							>
								<div>
									<div className="flex items-center justify-between gap-2">
										<Badge variant={item.variant}>{item.badge}</Badge>
										<Icon
											className="size-4 text-muted-foreground transition-colors group-hover:text-primary"
											aria-hidden="true"
										/>
									</div>
									<h3 className="mt-3 text-sm font-bold text-foreground">
										{item.judul}
									</h3>
									<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
										{item.isi}
									</p>
								</div>
							</a>
						)
					})}
				</div>
			</section>

			{/* Band 2: Alur Pengaduan 5 Langkah */}
			<section id="alur" className="border-y border-border bg-card py-16">
				<div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-20">
					<p className="text-xs font-bold uppercase tracking-wider text-primary">
						ALUR LAYANAN · TERUKUR &amp; TRANSPARAN
					</p>
					<h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
						Tidak Ada Lagi Pengaduan yang Hilang Tanpa Kabar
					</h2>
					<p className="mt-2 max-w-2xl text-sm text-muted-foreground">
						Dari laporan masuk hingga selesai, setiap langkah tercatat dan dapat
						Anda pantau secara terbuka.
					</p>

					<div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
						{alur.map((step) => (
							<div
								key={step.no}
								className={`rounded-xl border p-5 transition-colors ${
									step.highlight
										? 'border-blue-200 bg-gov-tint-blue/80 dark:border-blue-900/60 dark:bg-blue-950/30'
										: 'border-border bg-background'
								}`}
							>
								<span
									className={`inline-flex rounded-md px-2 py-1 text-xs font-bold ${
										step.highlight
											? 'bg-gov-navy text-white dark:bg-primary'
											: 'bg-primary text-primary-foreground'
									}`}
								>
									{step.no}
								</span>
								<h3 className="mt-4 text-sm font-bold text-foreground">
									{step.judul}
								</h3>
								<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
									{step.isi}
								</p>
							</div>
						))}
					</div>
				</div>
			</section>

			{/* Band 3: 6 Kategori Fasilitas Umum */}
			<section
				id="kategori"
				className="mx-auto w-full max-w-[1440px] px-4 py-16 sm:px-8 lg:px-20"
			>
				<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<p className="text-xs font-bold uppercase tracking-wider text-primary">
							CAKUPAN LAYANAN PUBLIK KABUPATEN BANDUNG
						</p>
						<h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
							Untuk Setiap Fasilitas Umum
						</h2>
						<p className="mt-2 text-sm text-muted-foreground">
							Pilih kategori yang paling sesuai, petugas akan meneruskannya ke
							OPD yang tepat.
						</p>
					</div>
					<Link
						href="/pengaduan/baru"
						className={buttonVariants({ variant: 'outline' })}
					>
						Buat Pengaduan Baru →
					</Link>
				</div>

				{kategori.length === 0 && (
					<p className="mt-8 rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
						Data kategori pengaduan belum tersedia.
					</p>
				)}
				<div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
					{kategori.map((item, index) => (
						<Link
							key={item.id}
							href={`/pengaduan/baru?kategori=${item.id}`}
							className="group flex flex-col justify-between rounded-xl border border-border bg-card p-6 shadow-xs transition-all hover:border-primary/50 hover:shadow-md"
						>
							<div>
								<Badge variant={index % 2 === 0 ? 'tint' : 'secondary'}>
									SLA {item.slaSelesaiHari} HARI
								</Badge>
								<h3 className="mt-3.5 text-base font-bold text-foreground">
									{item.nama}
								</h3>
								{item.deskripsi && (
									<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
										{item.deskripsi}
									</p>
								)}
							</div>
							<span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-primary transition-transform group-hover:translate-x-0.5">
								Laporkan <span aria-hidden="true">→</span>
							</span>
						</Link>
					))}
				</div>
			</section>

			{/* Band 5: FAQ & Helpdesk Callout */}
			<section
				id="faq"
				className="mx-auto w-full max-w-[1440px] px-4 py-16 sm:px-8 lg:px-20"
			>
				<div className="grid items-start gap-8 lg:grid-cols-[1.5fr_0.9fr]">
					<div>
						<p className="text-xs font-bold uppercase tracking-wider text-primary">
							PUSAT BANTUAN WARGA
						</p>
						<h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
							Pertanyaan Umum (FAQ)
						</h2>

						<Accordion defaultValue={[faq[0].q]} className="mt-6 space-y-3">
							{faq.map((item) => (
								<AccordionItem
									key={item.q}
									value={item.q}
									className="rounded-xl border border-border bg-card px-5 shadow-xs last:border-b"
								>
									<AccordionTrigger className="py-4 text-sm font-semibold text-foreground hover:no-underline">
										{item.q}
									</AccordionTrigger>
									<AccordionContent className="pb-4 text-xs leading-relaxed text-muted-foreground">
										{item.a}
									</AccordionContent>
								</AccordionItem>
							))}
						</Accordion>
					</div>

					<aside className="rounded-2xl bg-gov-navy p-7 text-white shadow-lg">
						<span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-200">
							<ShieldCheck className="size-3.5" aria-hidden="true" />
							LAYANAN BANTUAN RESMI
						</span>
						<h3 className="mt-4 text-xl font-bold leading-snug">
							Masih Punya Pertanyaan atau Ingin Melapor Sekarang?
						</h3>
						<p className="mt-3 text-xs leading-relaxed text-slate-300">
							Tim verifikator Diskominfo Kabupaten Bandung siap membantu Anda
							pada jam kerja, atau kirim laporan daring 24 jam melalui portal
							ini.
						</p>

						<div className="mt-6 flex flex-col gap-3">
							<Link
								href="/pengaduan/baru"
								className={buttonVariants({
									variant: 'inverse',
									size: 'lg',
									className: 'w-full justify-center'
								})}
							>
								Buat Pengaduan Baru
								<ArrowRight className="size-4" aria-hidden="true" />
							</Link>
							<a
								href="tel:112"
								className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20"
							>
								Hubungi Bandung Siaga 112
							</a>
						</div>

						<p className="mt-6 border-t border-white/10 pt-4 text-center text-xs text-slate-300">
							laporcepat@bandungkab.go.id · (022) 5891183
						</p>
					</aside>
				</div>
			</section>

			{/* Band 6: Darurat 112 Banner + UU KIP & GPR */}
			<section
				id="informasi-publik"
				className="mx-auto w-full max-w-[1440px] space-y-14 px-4 pb-16 sm:px-8 lg:px-20"
			>
				{/* Darurat 112 Banner */}
				<div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-xs sm:flex-row sm:items-center">
					<div className="flex items-start gap-4 sm:items-center">
						<span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gov-navy text-sm font-bold text-white">
							112
						</span>
						<div>
							<h3 className="text-base font-bold text-foreground">
								Butuh Penanganan Darurat Segera? Hubungi Bandung Siaga 112
							</h3>
							<p className="mt-0.5 text-xs text-muted-foreground">
								Untuk kebakaran, bencana alam, kecelakaan, atau kegawatdaruratan
								medis di Kab. Bandung — aktif 24 jam, bebas pulsa.
							</p>
						</div>
					</div>
					<a
						href="tel:112"
						className={buttonVariants({
							variant: 'navy',
							size: 'lg',
							className: 'w-full shrink-0 justify-center sm:w-auto'
						})}
					>
						Hubungi 112 Sekarang
					</a>
				</div>


				{/* UU No. 14/2008 KIP & Siaran Resmi GPR */}
				{/* <div>
					<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
						<div>
							<p className="text-xs font-bold uppercase tracking-wider text-primary">
								TRANSPARANSI &amp; KETERBUKAAN INFORMASI · UU NO. 14/2008 KIP
							</p>
							<h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
								Informasi Publik &amp; Pembaruan Resmi Pemkab Bandung
							</h2>
						</div>
						<Link
							href="/pengaduan"
							className={buttonVariants({ variant: 'outline', size: 'sm' })}
						>
							Portal PPID →
						</Link>
					</div>

					<div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
						<div className="flex flex-col justify-between gap-4">
							<div className="grid gap-4 sm:grid-cols-3">
								{informasiKip.map((info) => (
									<div
										key={info.tag}
										className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs"
									>
										<div>
											<Badge variant={info.variant}>{info.tag}</Badge>
											<h3 className="mt-3 text-sm font-bold text-foreground">
												{info.judul}
											</h3>
											<p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
												{info.isi}
											</p>
										</div>
										<Link
											href={info.href}
											className="mt-4 inline-flex items-center text-xs font-semibold text-primary hover:underline"
										>
											{info.cta}
										</Link>
									</div>
								))}
							</div>

							<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3.5 text-xs text-muted-foreground">
								<span className="inline-flex items-center gap-2">
									<Building2
										className="size-4 text-primary"
										aria-hidden="true"
									/>
									Dasar Hukum: UU No. 14/2008 KIP · Perda Kab. Bandung · Standar
									Pelayanan Minimal · Zona Integritas
								</span>
								<Link
									href="/pengaduan"
									className="font-semibold text-primary hover:underline"
								>
									Portal JDIH →
								</Link>
							</div>
						</div>

						<div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
							<div className="flex items-center justify-between bg-gov-navy px-5 py-3.5 text-xs text-white">
								<span className="font-bold uppercase tracking-wider">
									SIARAN RESMI &amp; GPR PEMKAB BANDUNG
								</span>
								<span className="text-[11px] font-medium text-slate-300">
									KOMDIGI · HUMAS
								</span>
							</div>
							<ul className="divide-y divide-border">
								{siaranGpr.map((berita) => (
									<li key={berita.judul} className="px-5 py-4">
										<p className="text-[11px] font-semibold text-primary">
											{berita.tanggal}
										</p>
										<p className="mt-1 text-xs font-semibold leading-relaxed text-foreground">
											{berita.judul}
										</p>
									</li>
								))}
							</ul>
						</div>
					</div>
				</div> */}
			</section>
		</div>
	)
}
