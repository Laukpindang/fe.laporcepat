import z from 'zod'
import type { Pengaduan, Status_pengaduan } from '@/const/pengaduan'
import { getTodayWibDate } from '@/lib/sla'
import { MAX_FILES } from './upload.schema'

export const createComplaintSchema = z.object({
	categoryId: z.string().trim().min(1, 'Kategori wajib dipilih'),
	title: z
		.string()
		.trim()
		.min(1, 'Judul pengaduan wajib diisi')
		.max(150, 'Judul pengaduan maksimal 150 karakter'),
	description: z
		.string()
		.trim()
		.min(20, 'Uraian & kronologi masalah minimal 20 karakter')
		.max(5000, 'Uraian & kronologi masalah maksimal 5000 karakter'),
	districtId: z.string().trim().min(1, 'Kecamatan wajib dipilih'),
	subDistrictId: z.string().trim().min(1, 'Desa/kelurahan wajib dipilih'),
	address: z
		.string()
		.trim()
		.min(1, 'Alamat lokasi wajib diisi')
		.max(300, 'Alamat lokasi maksimal 300 karakter'),
	coordinates: z.string().trim().max(50, 'Koordinat tidak valid').optional(),
	/** Format YYYY-MM-DD */
	incidentDate: z.iso
		.date('Tanggal kejadian tidak valid')
		.refine((val) => val <= getTodayWibDate(), {
			error: 'Tanggal kejadian tidak boleh melewati hari ini'
		}),
	attachmentUrls: z
		.array(
			z.url({ protocol: /^https?$/, error: 'URL lampiran foto tidak valid' })
		)
		.max(MAX_FILES, `Maksimal ${MAX_FILES} foto`)
		.default([]),
	isAnonymous: z.boolean()
})
export type TCreateComplaint = z.input<typeof createComplaintSchema>

export const publicFeedSchema = z.object({
	search: z.string().trim().max(100).optional(),
	status: z.enum(['Diproses', 'Selesai']).optional(),
	kecamatan: z.string().trim().max(100).optional()
})
export type TPublicFeedInput = z.infer<typeof publicFeedSchema>

/** Data publik: tanpa alamat lengkap, uraian, foto, dan kontak pelapor */
export type PengaduanPublik = Omit<Pengaduan, 'lokasi'> & { pelapor: string }

export type StatusLinimasa = Status_pengaduan | 'Klarifikasi'

export type LacakPengaduan = PengaduanPublik & {
	timeline: Array<{ status: StatusLinimasa; waktu: string }>
}

export interface PetaKecamatan {
	kecamatan: string
	diproses: number
	selesai: number
}

export interface StatistikPublik {
	totalDitangani: number
	totalKecamatan: number
	kecamatanAktif: number
	persenSesuaiSla: number | null
	rataRataResponsHari: number | null
}

export interface DetailPengaduan extends Pengaduan {
	uraian: string
	desa: string
	koordinat: string | null
	tanggalLapor: string
	tanggalKejadian: string
	foto: string[]
	sla: { batasHari: number; terpakai: number }
	timeline: Array<{ status: StatusLinimasa; waktu: string; catatan: string }>
	tanggapan: { petugas: string; waktu: string; isi: string } | null
}

export interface RingkasanPengaduan {
	totalLaporan: number
	sedangDiproses: number
	selesaiSesuaiSla: number
	ditolak: number
}
