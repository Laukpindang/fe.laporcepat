import z from 'zod'
import type { Priority, Status } from '@/generated/prisma/enums'

export const AUDIT_ACTIVITY_TYPES = [
	'verifikasi',
	'pengaduanBaru',
	'selesai',
	'penggunaBaru',
	'melewatiSla'
] as const

export const auditActivityTypeSchema = z.enum(AUDIT_ACTIVITY_TYPES)
export type AuditActivityType = z.infer<typeof auditActivityTypeSchema>

export type TimelineStatus =
	| 'Diterima'
	| 'Diverifikasi'
	| 'Diproses'
	| 'Selesai'
	| 'Ditolak'

export const complaintTimelineQuerySchema = z.object({
	complaintId: z.string().trim().min(1, 'ID pengaduan wajib diisi')
})

export type TComplaintTimelineQueryInput = z.input<
	typeof complaintTimelineQuerySchema
>
export type TComplaintTimelineQuery = z.infer<
	typeof complaintTimelineQuerySchema
>

export const recentActivitiesQuerySchema = z.object({
	limit: z
		.number()
		.int('Batas aktivitas harus berupa bilangan bulat')
		.min(1, 'Minimal 1 aktivitas')
		.max(50, 'Maksimal 50 aktivitas')
		.default(10),
	types: z.array(auditActivityTypeSchema).min(1).optional(),
	departmentId: z.string().trim().min(1, 'ID OPD tidak boleh kosong').optional()
})

export type TRecentActivitiesQueryInput = z.input<
	typeof recentActivitiesQuerySchema
>
export type TRecentActivitiesQuery = z.infer<typeof recentActivitiesQuerySchema>

export interface ComplaintTimelineStep {
	id: string
	status: TimelineStatus
	statusDb: Status
	waktu: string
	timestamp: string
	catatan: string
	sumber: string
}

export interface ComplaintTimelineResult {
	complaintId: string
	judul: string
	kategori: string
	statusTerkini: TimelineStatus
	statusDb: Status
	prioritas: Priority
	opd: string
	kecamatan: string
	sla: {
		batasResponsHari: number
		batasSelesaiHari: number
		terpakaiHari: number
		sisaHari: number
		terlambatHari: number
	}
	rejection: {
		reason: string
		description: string
	} | null
	timeline: ComplaintTimelineStep[]
}

export interface SystemActivityItem {
	id: string
	jenis: AuditActivityType
	pesan: string
	waktu: string
	timestamp: string
	targetId: string
	targetType: 'complaint' | 'user'
}

export interface RecentSystemActivitiesResult {
	items: SystemActivityItem[]
	generatedAt: string
}
