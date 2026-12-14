import z from 'zod'
import { Priority } from '@/generated/prisma/enums'

export const VERIFIKASI_PRIORITY_UI = [
	'Rendah',
	'Sedang',
	'Tinggi',
	'Darurat'
] as const

export type VerifikasiPriorityUi = (typeof VERIFIKASI_PRIORITY_UI)[number]

export const ALASAN_PENOLAKAN_OPTIONS = [
	'Bukan wewenang pemerintah Kabupaten Bandung',
	'Informasi pengaduan tidak lengkap/jelas',
	'Laporan duplikat',
	'Bukti tidak sesuai',
	'Lainnya'
] as const

export const disposisiSchema = z.object({
	departmentId: z.string().trim().min(1, 'OPD tujuan disposisi wajib dipilih'),
	priority: z.enum([
		'Rendah',
		'Sedang',
		'Tinggi',
		'Darurat',
		'RENDAH',
		'SEDANG',
		'TINGGI',
		'DARURAT'
	]),
	note: z
		.string()
		.trim()
		.min(5, 'Catatan disposisi minimal 5 karakter')
		.max(1000, 'Catatan disposisi maksimal 1000 karakter')
})

export type TDisposisiInput = z.infer<typeof disposisiSchema>

export const klarifikasiSchema = z.object({
	note: z
		.string()
		.trim()
		.min(5, 'Catatan klarifikasi minimal 5 karakter')
		.max(1000, 'Catatan klarifikasi maksimal 1000 karakter')
})

export type TKlarifikasiInput = z.infer<typeof klarifikasiSchema>

export const penolakanSchema = z.object({
	reason: z
		.string()
		.trim()
		.min(3, 'Alasan penolakan wajib dipilih')
		.max(200, 'Alasan penolakan maksimal 200 karakter'),
	description: z
		.string()
		.trim()
		.min(5, 'Catatan penolakan minimal 5 karakter')
		.max(1000, 'Catatan penolakan maksimal 1000 karakter')
})

export type TPenolakanInput = z.infer<typeof penolakanSchema>

export function mapPriorityToDb(
	value: TDisposisiInput['priority']
): Priority {
	switch (value) {
		case 'Rendah':
		case 'RENDAH':
			return Priority.RENDAH
		case 'Sedang':
		case 'SEDANG':
			return Priority.SEDANG
		case 'Tinggi':
		case 'TINGGI':
			return Priority.TINGGI
		case 'Darurat':
		case 'DARURAT':
			return Priority.DARURAT
	}
}
