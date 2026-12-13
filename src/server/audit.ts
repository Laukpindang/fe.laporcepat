'use server'

import { headers } from 'next/headers'
import { Priority, type Role, Status } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import {
	diffDays,
	getComplaintStartDate,
	getOverdueDays,
	getSlaRuleForCategory,
	type SlaComplaintRecord
} from '@/lib/sla'
import {
	AUDIT_ACTIVITY_TYPES,
	type AuditActivityType,
	type ComplaintTimelineResult,
	type ComplaintTimelineStep,
	complaintTimelineQuerySchema,
	type RecentSystemActivitiesResult,
	recentActivitiesQuerySchema,
	type SystemActivityItem,
	type TComplaintTimelineQueryInput,
	type TimelineStatus,
	type TRecentActivitiesQueryInput
} from '@/schemas/audit.schema'
import type { ActionResult } from '@/schemas/sla.schema'

export type { ActionResult }

const ALLOWED_STAFF_ROLES: ReadonlySet<Role> = new Set(['ADMIN', 'OPD'])
const MS_PER_MINUTE = 1000 * 60
const MS_PER_HOUR = MS_PER_MINUTE * 60
const MS_PER_DAY = MS_PER_HOUR * 24

async function getAuthenticatedUser(): Promise<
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

	const role = (session.user as { role?: Role }).role ?? 'PELAPOR'

	return {
		ok: true,
		userId: session.user.id,
		role
	}
}

function mapDbStatusToTimelineStatus(status: Status): TimelineStatus {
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

function formatDateTimeId(date: Date): string {
	return date.toLocaleString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		timeZone: 'Asia/Jakarta'
	})
}

function formatRelativeTimeId(date: Date, now: Date): string {
	const diffMs = Math.max(0, now.getTime() - date.getTime())

	if (diffMs < MS_PER_MINUTE) {
		return 'Baru saja'
	}
	if (diffMs < MS_PER_HOUR) {
		const minutes = Math.floor(diffMs / MS_PER_MINUTE)
		return `${minutes} menit lalu`
	}
	if (diffMs < MS_PER_DAY) {
		const hours = Math.floor(diffMs / MS_PER_HOUR)
		return `${hours} jam lalu`
	}

	const days = Math.floor(diffMs / MS_PER_DAY)
	if (days <= 7) {
		return `${days} hari lalu`
	}

	return date.toLocaleDateString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'Asia/Jakarta'
	})
}

export async function getComplaintTimeline(
	input: TComplaintTimelineQueryInput
): Promise<ActionResult<ComplaintTimelineResult>> {
	const authCheck = await getAuthenticatedUser()
	if (!authCheck.ok) {
		return { success: false, error: authCheck.error }
	}

	const parsed = complaintTimelineQuerySchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'ID pengaduan tidak valid'
		}
	}

	try {
		const complaint = await db.complaint.findUnique({
			where: { id: parsed.data.complaintId },
			select: {
				id: true,
				title: true,
				category: true,
				createdAt: true,
				updatedAt: true,
				reporterId: true,
				departmentId: true,
				district: {
					select: { name: true }
				},
				department: {
					select: { name: true }
				},
				condition: {
					select: {
						status: true,
						priority: true,
						lastResponseAt: true,
						createdAt: true,
						finishedAt: true
					}
				},
				rejection: {
					select: {
						reason: true,
						description: true,
						isActive: true
					}
				}
			}
		})

		if (!complaint) {
			return { success: false, error: 'Pengaduan tidak ditemukan' }
		}

		const isStaff = ALLOWED_STAFF_ROLES.has(authCheck.role)
		if (!isStaff && complaint.reporterId !== authCheck.userId) {
			return {
				success: false,
				error: 'Forbidden: Anda tidak memiliki akses ke riwayat pengaduan ini'
			}
		}

		const now = new Date()
		const statusDb = complaint.condition?.status ?? Status.MENUNGGU
		const prioritas = complaint.condition?.priority ?? Priority.SEDANG
		const statusTerkini = mapDbStatusToTimelineStatus(statusDb)

		const timeline: ComplaintTimelineStep[] = [
			{
				id: `${complaint.id}:received`,
				status: 'Diterima',
				statusDb: Status.MENUNGGU,
				waktu: formatDateTimeId(complaint.createdAt),
				timestamp: complaint.createdAt.toISOString(),
				catatan: `Laporan diterima sistem dengan nomor tiket ${complaint.id}.`,
				sumber: 'Sistem LaporCepat'
			}
		]

		const lastResponseAt = complaint.condition?.lastResponseAt ?? null

		if (statusDb === Status.MENUNGGU && lastResponseAt) {
			timeline.push({
				id: `${complaint.id}:responded`,
				status: 'Diterima',
				statusDb: Status.MENUNGGU,
				waktu: formatDateTimeId(lastResponseAt),
				timestamp: lastResponseAt.toISOString(),
				catatan:
					'Petugas memberikan tanggapan awal dan meninjau kelengkapan laporan.',
				sumber: 'Petugas Verifikasi'
			})
		}

		if (statusDb === Status.DIPROSES) {
			const processedAt = lastResponseAt ?? complaint.updatedAt
			timeline.push({
				id: `${complaint.id}:processed`,
				status: 'Diproses',
				statusDb: Status.DIPROSES,
				waktu: formatDateTimeId(processedAt),
				timestamp: processedAt.toISOString(),
				catatan: `Didisposisikan dan ditindaklanjuti oleh ${complaint.department.name}.`,
				sumber: complaint.department.name
			})
		}

		if (statusDb === Status.SELESAI) {
			const finishedAt = complaint.condition?.finishedAt ?? complaint.updatedAt
			if (lastResponseAt && lastResponseAt.getTime() < finishedAt.getTime()) {
				timeline.push({
					id: `${complaint.id}:processed`,
					status: 'Diproses',
					statusDb: Status.DIPROSES,
					waktu: formatDateTimeId(lastResponseAt),
					timestamp: lastResponseAt.toISOString(),
					catatan: `Didisposisikan dan ditindaklanjuti oleh ${complaint.department.name}.`,
					sumber: complaint.department.name
				})
			}

			timeline.push({
				id: `${complaint.id}:finished`,
				status: 'Selesai',
				statusDb: Status.SELESAI,
				waktu: formatDateTimeId(finishedAt),
				timestamp: finishedAt.toISOString(),
				catatan: `Penanganan pengaduan diselesaikan oleh ${complaint.department.name}.`,
				sumber: complaint.department.name
			})
		}

		if (statusDb === Status.DITOLAK) {
			const rejectedAt = complaint.condition?.finishedAt ?? complaint.updatedAt
			const rejectionReason = complaint.rejection?.reason
			const rejectionDesc = complaint.rejection?.description
			const catatan = rejectionReason
				? rejectionDesc
					? `Laporan ditolak (${rejectionReason}): ${rejectionDesc}`
					: `Laporan ditolak dengan alasan: ${rejectionReason}.`
				: 'Laporan dinyatakan tidak valid dan ditolak oleh verifikator.'

			timeline.push({
				id: `${complaint.id}:rejected`,
				status: 'Ditolak',
				statusDb: Status.DITOLAK,
				waktu: formatDateTimeId(rejectedAt),
				timestamp: rejectedAt.toISOString(),
				catatan,
				sumber: 'Petugas Verifikasi'
			})
		}

		const slaRecord: SlaComplaintRecord = {
			id: complaint.id,
			title: complaint.title,
			category: complaint.category,
			createdAt: complaint.createdAt,
			districtName: complaint.district.name,
			departmentId: complaint.departmentId,
			departmentName: complaint.department.name,
			condition: complaint.condition
				? {
						status: complaint.condition.status,
						lastResponseAt: complaint.condition.lastResponseAt,
						createdAt: complaint.condition.createdAt,
						finishedAt: complaint.condition.finishedAt
					}
				: null
		}

		const rule = getSlaRuleForCategory(complaint.category)
		const startAt = getComplaintStartDate(slaRecord)
		const endAt =
			statusDb === Status.SELESAI || statusDb === Status.DITOLAK
				? (complaint.condition?.finishedAt ?? complaint.updatedAt)
				: now
		const terpakaiHari = Math.round(diffDays(startAt, endAt))
		const sisaHari = Math.max(0, rule.selesaiHari - terpakaiHari)
		const terlambatHari = getOverdueDays(slaRecord, now)

		return {
			success: true,
			data: {
				complaintId: complaint.id,
				judul: complaint.title,
				kategori: complaint.category,
				statusTerkini,
				statusDb,
				prioritas,
				opd: complaint.department.name,
				kecamatan: complaint.district.name,
				sla: {
					batasResponsHari: rule.responsHari,
					batasSelesaiHari: rule.selesaiHari,
					terpakaiHari,
					sisaHari,
					terlambatHari
				},
				rejection: complaint.rejection
					? {
							reason: complaint.rejection.reason,
							description: complaint.rejection.description
						}
					: null,
				timeline
			}
		}
	} catch (err: unknown) {
		const message =
			err instanceof Error ? err.message : 'Gagal memuat riwayat pengaduan'
		return { success: false, error: message }
	}
}

export async function getRecentSystemActivities(
	input: TRecentActivitiesQueryInput = {}
): Promise<ActionResult<RecentSystemActivitiesResult>> {
	const authCheck = await getAuthenticatedUser()
	if (!authCheck.ok) {
		return { success: false, error: authCheck.error }
	}

	if (!ALLOWED_STAFF_ROLES.has(authCheck.role)) {
		return {
			success: false,
			error:
				'Forbidden: hanya ADMIN atau OPD yang dapat mengakses aktivitas sistem'
		}
	}

	const parsed = recentActivitiesQuerySchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error:
				parsed.error.issues[0]?.message ??
				'Parameter aktivitas sistem tidak valid'
		}
	}

	const { limit, types, departmentId } = parsed.data
	const enabledTypes = new Set<AuditActivityType>(types ?? AUDIT_ACTIVITY_TYPES)
	const departmentWhere = departmentId ? { departmentId } : {}
	const now = new Date()

	try {
		const [
			newComplaints,
			respondedConditions,
			finishedConditions,
			newUsers,
			activeComplaints
		] = await Promise.all([
			enabledTypes.has('pengaduanBaru')
				? db.complaint.findMany({
						where: departmentWhere,
						orderBy: { createdAt: 'desc' },
						take: limit,
						select: {
							id: true,
							createdAt: true,
							district: { select: { name: true } }
						}
					})
				: Promise.resolve([]),
			enabledTypes.has('verifikasi')
				? db.complaintCondition.findMany({
						where: {
							lastResponseAt: { not: null },
							...(departmentId ? { complaint: { is: { departmentId } } } : {})
						},
						orderBy: { lastResponseAt: 'desc' },
						take: limit,
						select: {
							complaintId: true,
							lastResponseAt: true,
							complaint: {
								select: {
									department: { select: { name: true } }
								}
							}
						}
					})
				: Promise.resolve([]),
			enabledTypes.has('selesai')
				? db.complaintCondition.findMany({
						where: {
							status: Status.SELESAI,
							finishedAt: { not: null },
							...(departmentId ? { complaint: { is: { departmentId } } } : {})
						},
						orderBy: { finishedAt: 'desc' },
						take: limit,
						select: {
							complaintId: true,
							finishedAt: true,
							complaint: {
								select: {
									department: { select: { name: true } }
								}
							}
						}
					})
				: Promise.resolve([]),
			enabledTypes.has('penggunaBaru') && !departmentId
				? db.user.findMany({
						orderBy: { createdAt: 'desc' },
						take: limit,
						select: {
							id: true,
							name: true,
							createdAt: true
						}
					})
				: Promise.resolve([]),
			enabledTypes.has('melewatiSla')
				? db.complaint.findMany({
						where: {
							...departmentWhere,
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
						select: {
							id: true,
							title: true,
							category: true,
							createdAt: true,
							departmentId: true,
							district: { select: { name: true } },
							department: { select: { name: true } },
							condition: {
								select: {
									status: true,
									lastResponseAt: true,
									createdAt: true,
									finishedAt: true
								}
							}
						}
					})
				: Promise.resolve([])
		])

		const events: Array<SystemActivityItem & { timestampMs: number }> = []

		for (const item of newComplaints) {
			events.push({
				id: `pengaduanBaru:${item.id}`,
				jenis: 'pengaduanBaru',
				pesan: `Pengaduan baru ${item.id} masuk dari ${item.district.name}`,
				waktu: formatRelativeTimeId(item.createdAt, now),
				timestamp: item.createdAt.toISOString(),
				timestampMs: item.createdAt.getTime(),
				targetId: item.id,
				targetType: 'complaint'
			})
		}

		for (const item of respondedConditions) {
			if (!item.lastResponseAt) continue
			events.push({
				id: `verifikasi:${item.complaintId}`,
				jenis: 'verifikasi',
				pesan: `${item.complaint.department.name} menindaklanjuti ${item.complaintId}`,
				waktu: formatRelativeTimeId(item.lastResponseAt, now),
				timestamp: item.lastResponseAt.toISOString(),
				timestampMs: item.lastResponseAt.getTime(),
				targetId: item.complaintId,
				targetType: 'complaint'
			})
		}

		for (const item of finishedConditions) {
			if (!item.finishedAt) continue
			events.push({
				id: `selesai:${item.complaintId}`,
				jenis: 'selesai',
				pesan: `${item.complaint.department.name} menyelesaikan ${item.complaintId}`,
				waktu: formatRelativeTimeId(item.finishedAt, now),
				timestamp: item.finishedAt.toISOString(),
				timestampMs: item.finishedAt.getTime(),
				targetId: item.complaintId,
				targetType: 'complaint'
			})
		}

		for (const user of newUsers) {
			events.push({
				id: `penggunaBaru:${user.id}`,
				jenis: 'penggunaBaru',
				pesan: `Pengguna baru mendaftar: ${user.name}`,
				waktu: formatRelativeTimeId(user.createdAt, now),
				timestamp: user.createdAt.toISOString(),
				timestampMs: user.createdAt.getTime(),
				targetId: user.id,
				targetType: 'user'
			})
		}

		for (const row of activeComplaints) {
			const record: SlaComplaintRecord = {
				id: row.id,
				title: row.title,
				category: row.category,
				createdAt: row.createdAt,
				districtName: row.district.name,
				departmentId: row.departmentId,
				departmentName: row.department.name,
				condition: row.condition
			}
			const overdueDays = getOverdueDays(record, now)
			if (overdueDays <= 0) continue

			const rule = getSlaRuleForCategory(row.category)
			const status = row.condition?.status ?? Status.MENUNGGU
			const thresholdDays =
				status === Status.MENUNGGU && !row.condition?.lastResponseAt
					? rule.responsHari
					: rule.selesaiHari
			const breachDate = new Date(
				getComplaintStartDate(record).getTime() + thresholdDays * MS_PER_DAY
			)

			events.push({
				id: `melewatiSla:${row.id}`,
				jenis: 'melewatiSla',
				pesan: `${row.id} melewati batas SLA (+${overdueDays} hari)`,
				waktu: formatRelativeTimeId(breachDate, now),
				timestamp: breachDate.toISOString(),
				timestampMs: breachDate.getTime(),
				targetId: row.id,
				targetType: 'complaint'
			})
		}

		events.sort((a, b) => b.timestampMs - a.timestampMs)

		const items: SystemActivityItem[] = events
			.slice(0, limit)
			.map(({ timestampMs: _timestampMs, ...item }) => item)

		return {
			success: true,
			data: {
				items,
				generatedAt: now.toISOString()
			}
		}
	} catch (err: unknown) {
		const message =
			err instanceof Error
				? err.message
				: 'Gagal memuat aktivitas terbaru sistem'
		return { success: false, error: message }
	}
}
