'use server'

import { headers } from 'next/headers'
import { type Role, Status } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import {
	buildOverdueComplaints,
	buildSlaMonitoringData,
	getMonthWindow,
	getRecentMonthWindows,
	type SlaComplaintRecord
} from '@/lib/sla'
import {
	type ActionResult,
	type OverdueComplaintsResult,
	overdueQuerySchema,
	type SlaMonitoringData,
	slaMonitoringFilterSchema,
	type TOverdueQueryInput,
	type TSlaMonitoringFilterInput
} from '@/schemas/sla.schema'

export type { ActionResult }

const ALLOWED_SLA_ROLES: ReadonlySet<Role> = new Set(['ADMIN', 'OPD'])

async function requireStaffSession(): Promise<
	{ ok: true; userId: string; role: Role } | { ok: false; error: string }
> {
	const session = await auth.api.getSession({
		headers: await headers()
	})

	if (!session?.user) {
		return {
			ok: false,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}

	const role = (session.user as { role?: Role }).role
	if (!role || !ALLOWED_SLA_ROLES.has(role)) {
		return {
			ok: false,
			error: 'Forbidden: hanya ADMIN atau OPD yang dapat mengakses data SLA'
		}
	}

	return {
		ok: true,
		userId: session.user.id,
		role
	}
}

const SLA_COMPLAINT_SELECT = {
	id: true,
	title: true,
	category: true,
	createdAt: true,
	departmentId: true,
	district: {
		select: {
			name: true
		}
	},
	department: {
		select: {
			name: true
		}
	},
	condition: {
		select: {
			status: true,
			lastResponseAt: true,
			createdAt: true,
			finishedAt: true
		}
	}
} as const

function mapComplaintToSlaRecord(row: {
	id: string
	title: string
	category: string
	createdAt: Date
	departmentId: string | null
	district: { name: string }
	department: { name: string } | null
	condition: {
		status: Status
		lastResponseAt: Date | null
		createdAt: Date
		finishedAt: Date | null
	} | null
}): SlaComplaintRecord {
	return {
		id: row.id,
		title: row.title,
		category: row.category,
		createdAt: row.createdAt,
		districtName: row.district.name,
		departmentId: row.departmentId,
		departmentName: row.department?.name ?? null,
		condition: row.condition
	}
}

export async function getSlaMonitoringData(
	input: TSlaMonitoringFilterInput = {}
): Promise<ActionResult<SlaMonitoringData>> {
	const authCheck = await requireStaffSession()
	if (!authCheck.ok) {
		return { success: false, error: authCheck.error }
	}

	const parsed = slaMonitoringFilterSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error:
				parsed.error.issues[0]?.message ?? 'Parameter filter SLA tidak valid'
		}
	}

	const {
		months,
		overdueLimit,
		referenceDate: refDateInput,
		departmentId
	} = parsed.data
	const referenceDate = refDateInput ? new Date(refDateInput) : new Date()

	const trendWindows = getRecentMonthWindows(referenceDate, months)
	const previousMonthWindow = getMonthWindow(
		referenceDate.getUTCFullYear(),
		referenceDate.getUTCMonth() - 1
	)
	const trendStart = trendWindows[0]?.start ?? previousMonthWindow.start
	const earliestWindowStart =
		trendStart.getTime() < previousMonthWindow.start.getTime()
			? trendStart
			: previousMonthWindow.start

	try {
		const [complaintRows, departments] = await Promise.all([
			db.complaint.findMany({
				where: {
					...(departmentId ? { departmentId } : {}),
					OR: [
						{ createdAt: { gte: earliestWindowStart } },
						{ condition: { is: null } },
						{
							condition: {
								is: {
									status: { in: [Status.MENUNGGU, Status.DIPROSES] }
								}
							}
						}
					]
				},
				select: SLA_COMPLAINT_SELECT
			}),
			db.department.findMany({
				where: {
					isActive: true,
					...(departmentId ? { id: departmentId } : {})
				},
				select: {
					id: true,
					name: true
				}
			})
		])

		const complaints = complaintRows.map(mapComplaintToSlaRecord)
		const data = buildSlaMonitoringData({
			complaints,
			departments,
			months,
			referenceDate,
			overdueLimit
		})

		return { success: true, data }
	} catch (err: unknown) {
		const message =
			err instanceof Error ? err.message : 'Gagal memuat data monitoring SLA'
		return { success: false, error: message }
	}
}

export async function getOverdueComplaints(
	input: TOverdueQueryInput = {}
): Promise<ActionResult<OverdueComplaintsResult>> {
	const authCheck = await requireStaffSession()
	if (!authCheck.ok) {
		return { success: false, error: authCheck.error }
	}

	const parsed = overdueQuerySchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error:
				parsed.error.issues[0]?.message ??
				'Parameter daftar pengaduan terlambat tidak valid'
		}
	}

	const { limit, referenceDate: refDateInput, departmentId } = parsed.data
	const referenceDate = refDateInput ? new Date(refDateInput) : new Date()

	try {
		const complaintRows = await db.complaint.findMany({
			where: {
				...(departmentId ? { departmentId } : {}),
				OR: [
					{ condition: { is: null } },
					{
						condition: {
							is: {
								status: { in: [Status.MENUNGGU, Status.DIPROSES] }
							}
						}
					}
				]
			},
			select: SLA_COMPLAINT_SELECT
		})

		const complaints = complaintRows.map(mapComplaintToSlaRecord)
		const data = buildOverdueComplaints(complaints, referenceDate, limit)

		return { success: true, data }
	} catch (err: unknown) {
		const message =
			err instanceof Error
				? err.message
				: 'Gagal memuat daftar pengaduan melewati batas SLA'
		return { success: false, error: message }
	}
}
