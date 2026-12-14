'use server'

import { headers } from 'next/headers'
import type { Prisma } from '@/generated/prisma/client'
import { Priority, type Role, Status } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import { formatWibDateYmd } from '@/lib/sla'
import {
	type ComplaintLogFilterOptions,
	type ComplaintLogItem,
	type ComplaintLogsExportResult,
	type ComplaintLogsResult,
	complaintLogExportSchema,
	complaintLogQuerySchema,
	type LogUiStatus,
	type TComplaintLogExportInput,
	type TComplaintLogQueryInput,
	type TLogStatusFilter
} from '@/schemas/log.schema'
import type { ActionResult } from '@/schemas/sla.schema'

export type { ActionResult }

const ALLOWED_LOG_ROLES: ReadonlySet<Role> = new Set(['ADMIN', 'OPD'])

const ACTIVE_UI_STATUSES: LogUiStatus[] = [
	'Diterima',
	'Diproses',
	'Selesai',
	'Ditolak'
]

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
	if (!role || !ALLOWED_LOG_ROLES.has(role)) {
		return {
			ok: false,
			error:
				'Forbidden: hanya ADMIN atau OPD yang dapat mengakses log pengaduan'
		}
	}

	return {
		ok: true,
		userId: session.user.id,
		role
	}
}

function mapDbStatusToUiStatus(status: Status): LogUiStatus {
	switch (status) {
		case Status.MENUNGGU:
			return 'Diterima'
		case Status.DIPROSES:
			return 'Diproses'
		case Status.SELESAI:
			return 'Selesai'
		case Status.DITOLAK:
			return 'Ditolak'
	}
}

function resolveStatusFilter(
	status?: TLogStatusFilter
): { kind: 'all' } | { kind: 'db'; status: Status } | { kind: 'none' } {
	if (!status || status === 'Semua Status') {
		return { kind: 'all' }
	}

	switch (status) {
		case 'Diterima':
		case Status.MENUNGGU:
			return { kind: 'db', status: Status.MENUNGGU }
		case 'Diproses':
		case Status.DIPROSES:
			return { kind: 'db', status: Status.DIPROSES }
		case 'Selesai':
		case Status.SELESAI:
			return { kind: 'db', status: Status.SELESAI }
		case 'Ditolak':
		case Status.DITOLAK:
			return { kind: 'db', status: Status.DITOLAK }
		case 'Diverifikasi':
			return { kind: 'none' }
	}
}

interface LogFilterParams {
	search?: string
	status?: TLogStatusFilter
	category?: string
	districtId?: string
	districtName?: string
	departmentId?: string
	ids?: string[]
}

function buildComplaintLogWhere(params: LogFilterParams): {
	empty: boolean
	where: Prisma.ComplaintWhereInput
} {
	if (params.ids && params.ids.length === 0) {
		return { empty: true, where: {} }
	}

	const statusResolution = resolveStatusFilter(params.status)
	if (statusResolution.kind === 'none') {
		return { empty: true, where: {} }
	}

	const conditions: Prisma.ComplaintWhereInput[] = []

	if (params.ids) {
		conditions.push({ id: { in: params.ids } })
	}

	if (statusResolution.kind === 'db') {
		if (statusResolution.status === Status.MENUNGGU) {
			conditions.push({
				OR: [
					{ condition: { is: null } },
					{ condition: { is: { status: Status.MENUNGGU } } }
				]
			})
		} else {
			conditions.push({
				condition: { is: { status: statusResolution.status } }
			})
		}
	}

	if (params.category && params.category !== 'Semua Kategori') {
		conditions.push({
			category: { equals: params.category, mode: 'insensitive' }
		})
	}

	if (params.districtId) {
		conditions.push({ districtId: params.districtId })
	}

	if (params.districtName && params.districtName !== 'Semua Kecamatan') {
		conditions.push({
			district: {
				is: {
					name: { equals: params.districtName, mode: 'insensitive' }
				}
			}
		})
	}

	if (params.departmentId) {
		conditions.push({ departmentId: params.departmentId })
	}

	if (params.search) {
		const q = params.search
		conditions.push({
			OR: [
				{ id: { contains: q, mode: 'insensitive' } },
				{ title: { contains: q, mode: 'insensitive' } },
				{ category: { contains: q, mode: 'insensitive' } },
				{
					reporter: {
						is: { name: { contains: q, mode: 'insensitive' } }
					}
				},
				{
					district: {
						is: { name: { contains: q, mode: 'insensitive' } }
					}
				},
				{
					department: {
						is: { name: { contains: q, mode: 'insensitive' } }
					}
				}
			]
		})
	}

	return {
		empty: false,
		where: conditions.length > 0 ? { AND: conditions } : {}
	}
}

const LOG_COMPLAINT_SELECT = {
	id: true,
	title: true,
	address: true,
	category: true,
	createdAt: true,
	districtId: true,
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
	reporter: {
		select: {
			name: true
		}
	},
	condition: {
		select: {
			status: true,
			priority: true
		}
	}
} as const

function mapComplaintToLogItem(row: {
	id: string
	title: string
	address: string
	category: string
	createdAt: Date
	districtId: string
	departmentId: string | null
	district: { name: string }
	department: { name: string } | null
	reporter: { name: string }
	condition: {
		status: Status
		priority: Priority
	} | null
}): ComplaintLogItem {
	const statusDb = row.condition?.status ?? Status.MENUNGGU
	const prioritas = row.condition?.priority ?? Priority.SEDANG

	return {
		id: row.id,
		tiket: row.id,
		judul: row.title,
		alamat: row.address,
		kategori: row.category,
		kecamatan: row.district.name,
		kecamatanId: row.districtId,
		pelapor: row.reporter.name,
		opd: row.department?.name ?? null,
		opdId: row.departmentId,
		tanggal: formatWibDateYmd(row.createdAt),
		createdAt: row.createdAt.toISOString(),
		status: mapDbStatusToUiStatus(statusDb),
		statusDb,
		prioritas
	}
}

function escapeCsvCell(value: string): string {
	const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
	if (/[",\n\r]/.test(safeValue)) {
		return `"${safeValue.replaceAll('"', '""')}"`
	}
	return safeValue
}

function buildComplaintLogsCsv(items: ComplaintLogItem[]): string {
	const header = [
		'Tiket',
		'Judul',
		'Kategori',
		'Kecamatan',
		'Pelapor',
		'OPD',
		'Tanggal',
		'Status',
		'Prioritas'
	]

	const rows = items.map((item) =>
		[
			item.tiket,
			item.judul,
			item.kategori,
			item.kecamatan,
			item.pelapor,
			item.opd ?? '-',
			item.tanggal,
			item.status,
			item.prioritas
		]
			.map(escapeCsvCell)
			.join(',')
	)

	return [header.join(','), ...rows].join('\n')
}

async function fetchFilterOptions(): Promise<ComplaintLogFilterOptions> {
	const [districts, categoryRows] = await Promise.all([
		db.district.findMany({
			orderBy: { name: 'asc' },
			select: { id: true, name: true }
		}),
		db.complaint.findMany({
			distinct: ['category'],
			select: { category: true },
			orderBy: { category: 'asc' }
		})
	])

	return {
		districts,
		categories: categoryRows.map((row) => row.category),
		statuses: [...ACTIVE_UI_STATUSES]
	}
}

async function fetchStatusCounts(): Promise<Record<LogUiStatus, number>> {
	const [grouped, withoutCondition] = await Promise.all([
		db.complaintCondition.groupBy({
			by: ['status'],
			_count: { _all: true }
		}),
		db.complaint.count({
			where: { condition: { is: null } }
		})
	])

	const counts: Record<LogUiStatus, number> = {
		Diterima: withoutCondition,
		Diverifikasi: 0,
		Diproses: 0,
		Selesai: 0,
		Ditolak: 0
	}

	for (const group of grouped) {
		const uiStatus = mapDbStatusToUiStatus(group.status)
		counts[uiStatus] += group._count._all
	}

	return counts
}

export async function getComplaintLogs(
	input: TComplaintLogQueryInput = {}
): Promise<ActionResult<ComplaintLogsResult>> {
	const authCheck = await requireStaffSession()
	if (!authCheck.ok) {
		return { success: false, error: authCheck.error }
	}

	const parsed = complaintLogQuerySchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error:
				parsed.error.issues[0]?.message ??
				'Parameter filter log pengaduan tidak valid'
		}
	}

	const {
		page,
		pageSize,
		search,
		status,
		category,
		districtId,
		districtName,
		departmentId,
		ids
	} = parsed.data

	const { empty, where } = buildComplaintLogWhere({
		search,
		status,
		category,
		districtId,
		districtName,
		departmentId,
		ids
	})

	try {
		if (empty) {
			const [totalArchive, statusCounts, filterOptions] = await Promise.all([
				db.complaint.count(),
				fetchStatusCounts(),
				fetchFilterOptions()
			])

			return {
				success: true,
				data: {
					items: [],
					pagination: {
						page: 1,
						pageSize,
						totalItems: 0,
						totalPages: 1,
						hasNextPage: false,
						hasPreviousPage: false
					},
					totalArchive,
					statusCounts,
					filterOptions
				}
			}
		}

		const [totalItems, totalArchive, initialRows, statusCounts, filterOptions] =
			await Promise.all([
				db.complaint.count({ where }),
				db.complaint.count(),
				db.complaint.findMany({
					where,
					select: LOG_COMPLAINT_SELECT,
					orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
					skip: (page - 1) * pageSize,
					take: pageSize
				}),
				fetchStatusCounts(),
				fetchFilterOptions()
			])

		const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
		const safePage = Math.min(page, totalPages)

		const rows =
			totalItems > 0 && safePage !== page
				? await db.complaint.findMany({
						where,
						select: LOG_COMPLAINT_SELECT,
						orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
						skip: (safePage - 1) * pageSize,
						take: pageSize
					})
				: initialRows

		return {
			success: true,
			data: {
				items: rows.map(mapComplaintToLogItem),
				pagination: {
					page: safePage,
					pageSize,
					totalItems,
					totalPages,
					hasNextPage: safePage < totalPages,
					hasPreviousPage: safePage > 1
				},
				totalArchive,
				statusCounts,
				filterOptions
			}
		}
	} catch (err: unknown) {
		const message =
			err instanceof Error ? err.message : 'Gagal memuat log pengaduan'
		return { success: false, error: message }
	}
}

export async function getComplaintLogsForExport(
	input: TComplaintLogExportInput = {}
): Promise<ActionResult<ComplaintLogsExportResult>> {
	const authCheck = await requireStaffSession()
	if (!authCheck.ok) {
		return { success: false, error: authCheck.error }
	}

	const parsed = complaintLogExportSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error:
				parsed.error.issues[0]?.message ??
				'Parameter ekspor log pengaduan tidak valid'
		}
	}

	const {
		maxRows,
		search,
		status,
		category,
		districtId,
		districtName,
		departmentId,
		ids
	} = parsed.data

	const { empty, where } = buildComplaintLogWhere({
		search,
		status,
		category,
		districtId,
		districtName,
		departmentId,
		ids
	})

	const dateStamp = formatWibDateYmd(new Date())
	const fileName = `log-audit-pengaduan-${dateStamp}.csv`

	try {
		if (empty) {
			return {
				success: true,
				data: {
					fileName,
					rowCount: 0,
					truncated: false,
					csv: buildComplaintLogsCsv([]),
					items: []
				}
			}
		}

		const rows = await db.complaint.findMany({
			where,
			select: LOG_COMPLAINT_SELECT,
			orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
			take: maxRows + 1
		})

		const truncated = rows.length > maxRows
		const slicedRows = truncated ? rows.slice(0, maxRows) : rows
		const items = slicedRows.map(mapComplaintToLogItem)

		return {
			success: true,
			data: {
				fileName,
				rowCount: items.length,
				truncated,
				csv: buildComplaintLogsCsv(items),
				items
			}
		}
	} catch (err: unknown) {
		const message =
			err instanceof Error ? err.message : 'Gagal mengekspor log pengaduan'
		return { success: false, error: message }
	}
}
