import z from 'zod'
import type { Status } from '@/generated/prisma/enums'

const isoDateStringSchema = z
	.string()
	.trim()
	.refine((val) => !Number.isNaN(Date.parse(val)), {
		error: 'Format tanggal referensi tidak valid'
	})

export const slaMonitoringFilterSchema = z.object({
	months: z
		.number()
		.int('Jumlah bulan harus berupa bilangan bulat')
		.min(1, 'Periode minimal 1 bulan')
		.max(12, 'Periode maksimal 12 bulan')
		.default(6),
	overdueLimit: z
		.number()
		.int('Batas daftar terlambat harus berupa bilangan bulat')
		.min(1, 'Minimal 1 pengaduan')
		.max(50, 'Maksimal 50 pengaduan')
		.default(5),
	referenceDate: isoDateStringSchema.optional(),
	departmentId: z.string().trim().min(1, 'ID OPD tidak boleh kosong').optional()
})

export type TSlaMonitoringFilterInput = z.input<
	typeof slaMonitoringFilterSchema
>
export type TSlaMonitoringFilter = z.infer<typeof slaMonitoringFilterSchema>

export const overdueQuerySchema = z.object({
	limit: z
		.number()
		.int('Batas daftar terlambat harus berupa bilangan bulat')
		.min(1, 'Minimal 1 pengaduan')
		.max(100, 'Maksimal 100 pengaduan')
		.default(5),
	referenceDate: isoDateStringSchema.optional(),
	departmentId: z.string().trim().min(1, 'ID OPD tidak boleh kosong').optional()
})

export type TOverdueQueryInput = z.input<typeof overdueQuerySchema>
export type TOverdueQuery = z.infer<typeof overdueQuerySchema>

export interface SlaSummaryItem {
	id: 'kepatuhan' | 'waktuRespons' | 'waktuPenyelesaian' | 'melewatiBatas'
	label: string
	value: number
	unit: '%' | 'hari' | 'pengaduan'
	/** Selisih dibanding bulan lalu (null jika tidak ada pembanding) */
	delta: number | null
	deltaUnit?: '%' | 'hari'
	/** Keterangan tambahan, mis. total pengaduan aktif */
	note?: string
}

export interface SlaTrendPoint {
	bulan: string
	tahun: number
	bulanAngka: number
	persen: number
	totalDievaluasi: number
	tepatWaktu: number
}

export interface SlaStandard {
	kategori: string
	responsHari: number
	selesaiHari: number
}

export interface OpdPerformance {
	departmentId: string
	opd: string
	ditangani: number
	selesai: number
	rataRataSelesaiHari: number
	tepatWaktuPersen: number
}

export interface OverdueComplaint {
	id: string
	judul: string
	kategori: string
	opd: string
	kecamatan: string
	status: Status
	terlambatHari: number
	createdAt: string
}

export interface SlaMonitoringData {
	periodeLabel: string
	ringkasan: SlaSummaryItem[]
	totalPengaduanAktif: number
	trenKepatuhan: SlaTrendPoint[]
	standarSla: SlaStandard[]
	kinerjaOpd: OpdPerformance[]
	melewatiBatas: OverdueComplaint[]
}

export interface OverdueComplaintsResult {
	items: OverdueComplaint[]
	totalOverdue: number
	totalActive: number
}

export type ActionResult<T> =
	| { success: true; data: T }
	| { success: false; error: string }
