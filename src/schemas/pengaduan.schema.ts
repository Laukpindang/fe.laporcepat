import z from 'zod'
import { MAX_FILES } from '@/schemas/upload.schema'

export const PENGADUAN_UI_STATUSES = [
	'Diterima',
	'Diverifikasi',
	'Diproses',
	'Selesai',
	'Ditolak'
] as const

export type PengaduanUiStatus = (typeof PENGADUAN_UI_STATUSES)[number]

const ymdSchema = z
	.string()
	.trim()
	.regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal kejadian tidak valid')

export const createComplaintSchema = z.object({
	categoryId: z.string().trim().min(1, 'Kategori wajib dipilih'),
	title: z
		.string()
		.trim()
		.min(5, 'Judul pengaduan minimal 5 karakter')
		.max(200, 'Judul pengaduan maksimal 200 karakter'),
	description: z
		.string()
		.trim()
		.min(20, 'Uraian & kronologi masalah minimal 20 karakter')
		.max(1000, 'Uraian & kronologi masalah maksimal 1000 karakter'),
	districtId: z.string().trim().min(1, 'Kecamatan wajib dipilih'),
	subDistrictId: z.string().trim().min(1, 'Desa/kelurahan wajib dipilih'),
	address: z
		.string()
		.trim()
		.min(5, 'Alamat/patokan lokasi minimal 5 karakter')
		.max(500, 'Alamat/patokan lokasi maksimal 500 karakter'),
	coordinates: z
		.string()
		.trim()
		.regex(
			/^-?\d{1,2}(\.\d+)?,\s*-?\d{1,3}(\.\d+)?$/,
			'Format koordinat harus "latitude, longitude"'
		)
		.nullish(),
	incidentDate: ymdSchema,
	attachmentUrls: z
		.array(z.url('URL lampiran tidak valid'))
		.max(MAX_FILES, `Maksimal ${MAX_FILES} foto bukti`)
		.default([]),
	isAnonymous: z.boolean().default(false),
	agreeStatement: z.literal(true, {
		error: 'Centang pernyataan kebenaran laporan sebelum mengirim'
	})
})

export type TCreateComplaintInput = z.input<typeof createComplaintSchema>

export const trackComplaintSchema = z.object({
	query: z
		.string()
		.trim()
		.min(2, 'Kata kunci minimal 2 karakter')
		.max(100, 'Kata kunci maksimal 100 karakter'),
	limit: z.number().int().min(1).max(20).default(6)
})

export type TTrackComplaintInput = z.input<typeof trackComplaintSchema>

export const publicFeedSchema = z.object({
	status: z.enum(PENGADUAN_UI_STATUSES).optional(),
	districtId: z.string().trim().min(1).optional(),
	limit: z.number().int().min(1).max(50).default(3)
})

export type TPublicFeedInput = z.input<typeof publicFeedSchema>

export interface SlaInfo {
	responsHari: number
	selesaiHari: number
	/** Batas hari yang sedang berlaku (respons bila belum ditanggapi, selain itu penyelesaian) */
	batasHari: number
	terpakaiHari: number
	sisaHari: number
	terlambatHari: number
	label: string
}

/** Data pengaduan yang aman ditampilkan ke publik (identitas pelapor disamarkan) */
export interface PublicComplaintItem {
	id: string
	judul: string
	kategori: string
	kecamatan: string
	opd: string | null
	status: PengaduanUiStatus
	anonim: boolean
	pelapor: string
	tanggalMasuk: string
	sisaSla: string
}

export interface MyComplaintItem extends PublicComplaintItem {
	desa: string
	alamat: string
}

export interface MyComplaintSummary {
	total: number
	perStatus: Record<PengaduanUiStatus, number>
	selesai: number
	selesaiTepatWaktu: number
	persenTepatWaktu: number | null
}

export interface MyComplaintsResult {
	items: MyComplaintItem[]
	ringkasan: MyComplaintSummary
}

export interface ComplaintTimelineEntry {
	id: string
	status: PengaduanUiStatus | 'Klarifikasi'
	waktu: string
	catatan: string
}

export interface ComplaintDetail {
	id: string
	isOwner: boolean
	judul: string
	kategori: string
	deskripsi: string
	alamat: string
	koordinat: string | null
	kecamatan: string
	desa: string
	opd: string | null
	status: PengaduanUiStatus
	anonim: boolean
	pelapor: string
	tanggalMasuk: string
	tanggalKejadian: string
	lampiran: string[]
	sla: SlaInfo | null
	linimasa: ComplaintTimelineEntry[]
	tanggapan: {
		petugas: string
		waktu: string
		isi: string
	} | null
}

export interface CreateComplaintResult {
	id: string
	kategori: string
	opdTujuan: string | null
	anonim: boolean
	slaResponsHari: number
	slaSelesaiHari: number
}

export interface MapDistrictPin {
	districtId: string
	kecamatan: string
	latitude: number
	longitude: number
	total: number
	perStatus: Record<PengaduanUiStatus, number>
}

export interface PublicMapResult {
	totalKecamatan: number
	pins: MapDistrictPin[]
}

export interface PublicStats {
	totalPengaduan: number
	totalDitangani: number
	persenSesuaiSla: number | null
	rataRataResponsHari: number | null
	totalKecamatan: number
	kecamatanAktif: number
}
