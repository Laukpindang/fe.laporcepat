import z from 'zod'
import type { Priority, Status } from '@/generated/prisma/enums'

export const LOG_UI_STATUS_VALUES = [
	'Diterima',
	'Diverifikasi',
	'Diproses',
	'Selesai',
	'Ditolak'
] as const

export type LogUiStatus = (typeof LOG_UI_STATUS_VALUES)[number]

export const logStatusFilterSchema = z.enum([
	'Semua Status',
	'Diterima',
	'Diverifikasi',
	'Diproses',
	'Selesai',
	'Ditolak',
	'MENUNGGU',
	'DIPROSES',
	'SELESAI',
	'DITOLAK'
])

export type TLogStatusFilter = z.infer<typeof logStatusFilterSchema>

const complaintLogFilterBaseSchema = z.object({
	search: z
		.string()
		.trim()
		.max(120, 'Kata kunci pencarian maksimal 120 karakter')
		.optional(),
	status: logStatusFilterSchema.optional(),
	category: z.string().trim().max(100, 'Kategori terlalu panjang').optional(),
	districtId: z
		.string()
		.trim()
		.min(1, 'ID kecamatan tidak boleh kosong')
		.optional(),
	districtName: z
		.string()
		.trim()
		.max(100, 'Nama kecamatan terlalu panjang')
		.optional(),
	departmentId: z
		.string()
		.trim()
		.min(1, 'ID OPD tidak boleh kosong')
		.optional(),
	ids: z.array(z.string().trim().min(1)).max(200).optional()
})

export const complaintLogQuerySchema = complaintLogFilterBaseSchema.extend({
	page: z
		.number()
		.int('Halaman harus berupa bilangan bulat')
		.min(1, 'Halaman minimal 1')
		.default(1),
	pageSize: z
		.number()
		.int('Jumlah item per halaman harus berupa bilangan bulat')
		.min(1, 'Minimal 1 item per halaman')
		.max(100, 'Maksimal 100 item per halaman')
		.default(10)
})

export type TComplaintLogQueryInput = z.input<typeof complaintLogQuerySchema>
export type TComplaintLogQuery = z.infer<typeof complaintLogQuerySchema>

export const complaintLogExportSchema = complaintLogFilterBaseSchema.extend({
	maxRows: z
		.number()
		.int('Batas ekspor harus berupa bilangan bulat')
		.min(1, 'Minimal 1 baris ekspor')
		.max(5000, 'Maksimal 5000 baris per ekspor')
		.default(1000)
})

export type TComplaintLogExportInput = z.input<typeof complaintLogExportSchema>
export type TComplaintLogExport = z.infer<typeof complaintLogExportSchema>

export interface ComplaintLogItem {
	id: string
	tiket: string
	judul: string
	alamat: string
	kategori: string
	kecamatan: string
	kecamatanId: string
	pelapor: string
	opd: string | null
	opdId: string | null
	tanggal: string
	createdAt: string
	status: LogUiStatus
	statusDb: Status
	prioritas: Priority
}

export interface ComplaintLogPagination {
	page: number
	pageSize: number
	totalItems: number
	totalPages: number
	hasNextPage: boolean
	hasPreviousPage: boolean
}

export interface ComplaintLogFilterOptions {
	districts: Array<{ id: string; name: string }>
	categories: string[]
	statuses: LogUiStatus[]
}

export interface ComplaintLogsResult {
	items: ComplaintLogItem[]
	pagination: ComplaintLogPagination
	totalArchive: number
	statusCounts: Record<LogUiStatus, number>
	filterOptions: ComplaintLogFilterOptions
}

export interface ComplaintLogsExportResult {
	fileName: string
	rowCount: number
	truncated: boolean
	csv: string
	items: ComplaintLogItem[]
}
