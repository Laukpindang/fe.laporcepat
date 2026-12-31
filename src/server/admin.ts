'use server'

import { headers } from 'next/headers'
import { type Role, Status } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import {
	getComplaintStartDate,
	getOverdueDays,
	getRecentMonthWindows,
	getSlaRuleForCategory,
	type SlaComplaintRecord
} from '@/lib/sla'

export interface DashboardSummaryItem {
	id: 'total' | 'aktif' | 'selesaiBulanIni' | 'pengguna'
	label: string
	value: number
	unit: 'pengaduan' | 'pengguna'
	delta: number | null
	deltaUnit?: '%' | 'pengguna'
	note?: string
}

export interface TrendPoint {
	bulan: string
	masuk: number
	selesai: number
}

export interface CategoryStat {
	kategori: string
	total: number
}

export interface DistrictStat {
	kecamatan: string
	total: number
}

export type StatusPengaduan = 'Selesai' | 'Diproses' | 'Menunggu' | 'Ditolak'

export interface StatusStat {
	status: StatusPengaduan
	total: number
	persen: number
}

export type ActivityType =
	| 'verifikasi'
	| 'pengaduanBaru'
	| 'selesai'
	| 'penggunaBaru'
	| 'melewatiSla'

export interface ActivityItem {
	id: string
	jenis: ActivityType
	pesan: string
	waktu: string
}

export interface AdminDashboardData {
	ringkasan: DashboardSummaryItem[]
	trenPengaduan: TrendPoint[]
	kategori: CategoryStat[]
	kecamatan: DistrictStat[]
	distribusiStatus: StatusStat[]
	aktivitasTerbaru: ActivityItem[]
}

function percentageChange(current: number, previous: number) {
	if (previous === 0) return current === 0 ? 0 : null
	return Math.round(((current - previous) / previous) * 100)
}

function relativeTime(date: Date, now: Date) {
	const elapsedMinutes = Math.max(
		0,
		Math.floor((now.getTime() - date.getTime()) / 60_000)
	)
	if (elapsedMinutes < 1) return 'Baru saja'
	if (elapsedMinutes < 60) return `${elapsedMinutes} menit lalu`
	const elapsedHours = Math.floor(elapsedMinutes / 60)
	if (elapsedHours < 24) return `${elapsedHours} jam lalu`
	const elapsedDays = Math.floor(elapsedHours / 24)
	if (elapsedDays <= 7) return `${elapsedDays} hari lalu`
	return date.toLocaleDateString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'Asia/Jakarta'
	})
}

async function requireAdmin() {
	const session = await auth.api.getSession({
		headers: await headers()
	})

	if (!session?.user) {
		return {
			success: false as const,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}

	const role = (session.user as { role?: string }).role
	if (role !== 'ADMIN') {
		return {
			success: false as const,
			error: 'Forbidden: hanya Admin yang dapat mengelola pengguna'
		}
	}

	return { success: true as const, userId: session.user.id }
}

export async function getAdminDashboardData() {
	const authorized = await requireAdmin()
	if (!authorized.success) return authorized

	const now = new Date()
	const monthWindows = getRecentMonthWindows(now, 12)
	const firstMonth = monthWindows[0]
	const currentWindow = monthWindows.at(-1)
	if (!firstMonth || !currentWindow) {
		throw new Error('Periode dashboard tidak tersedia')
	}

	const activeWhere = {
		OR: [
			{ condition: { is: null } },
			{
				condition: {
					is: { status: { in: [Status.MENUNGGU, Status.DIPROSES] } }
				}
			}
		]
	}

	const [
		totalComplaints,
		activeRows,
		activeUsers,
		monthUsers,
		complaintTrends,
		finishedTrends,
		categoryGroups,
		districtGroups,
		districts,
		statusGroups,
		complaintsWithoutCondition,
		newComplaints,
		respondedComplaints,
		finishedComplaints,
		newUsers
	] = await Promise.all([
		db.complaint.count(),
		db.complaint.findMany({
			where: activeWhere,
			select: {
				id: true,
				title: true,
				category: true,
				createdAt: true,
				district: { select: { name: true } },
				departmentId: true,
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
		}),
		db.user.count({ where: { isActive: true } }),
		db.user.count({
			where: {
				createdAt: { gte: currentWindow.start, lt: currentWindow.end }
			}
		}),
		db.complaint.findMany({
			where: { createdAt: { gte: firstMonth.start } },
			select: { createdAt: true }
		}),
		db.complaintCondition.findMany({
			where: { finishedAt: { gte: firstMonth.start } },
			select: { finishedAt: true }
		}),
		db.complaint.groupBy({
			by: ['category'],
			_count: { _all: true },
			orderBy: { _count: { category: 'desc' } }
		}),
		db.complaint.groupBy({
			by: ['districtId'],
			_count: { _all: true },
			orderBy: { _count: { districtId: 'desc' } }
		}),
		db.district.findMany({ select: { id: true, name: true } }),
		db.complaintCondition.groupBy({
			by: ['status'],
			_count: { _all: true }
		}),
		db.complaint.count({ where: { condition: { is: null } } }),
		db.complaint.findMany({
			orderBy: { createdAt: 'desc' },
			take: 10,
			select: {
				id: true,
				createdAt: true,
				district: { select: { name: true } }
			}
		}),
		db.complaintCondition.findMany({
			where: { lastResponseAt: { not: null } },
			orderBy: { lastResponseAt: 'desc' },
			take: 10,
			select: {
				complaintId: true,
				lastResponseAt: true,
				complaint: { select: { department: { select: { name: true } } } }
			}
		}),
		db.complaintCondition.findMany({
			where: { status: Status.SELESAI, finishedAt: { not: null } },
			orderBy: { finishedAt: 'desc' },
			take: 10,
			select: {
				complaintId: true,
				finishedAt: true,
				complaint: { select: { department: { select: { name: true } } } }
			}
		}),
		db.user.findMany({
			orderBy: { createdAt: 'desc' },
			take: 10,
			select: { id: true, name: true, createdAt: true }
		})
	])

	const trends = monthWindows.map((window) => ({
		bulan: window.bulan,
		masuk: complaintTrends.filter(
			(item) => item.createdAt >= window.start && item.createdAt < window.end
		).length,
		selesai: finishedTrends.filter(
			(item) =>
				item.finishedAt !== null &&
				item.finishedAt >= window.start &&
				item.finishedAt < window.end
		).length
	}))
	const currentMonth = trends.at(-1)
	const previousMonth = trends.at(-2)
	if (!currentMonth || !previousMonth) {
		throw new Error('Data tren dashboard tidak lengkap')
	}

	const overdueCount = activeRows.reduce((count, row) => {
		const record: SlaComplaintRecord = {
			id: row.id,
			title: row.title,
			category: row.category,
			createdAt: row.createdAt,
			districtName: row.district.name,
			departmentId: row.departmentId,
			departmentName: row.department?.name ?? null,
			condition: row.condition
		}
		return count + (getOverdueDays(record, now) > 0 ? 1 : 0)
	}, 0)

	const categoryData = categoryGroups.map((group) => ({
		kategori: group.category,
		total: group._count._all
	}))
	const districtNames = new Map(
		districts.map((district) => [district.id, district.name])
	)
	const districtData = districtGroups
		.map((group) => ({
			kecamatan: districtNames.get(group.districtId) ?? 'Tidak diketahui',
			total: group._count._all
		}))
		.slice(0, 8)

	const statusTotals: Record<StatusPengaduan, number> = {
		Selesai: 0,
		Diproses: 0,
		Menunggu: complaintsWithoutCondition,
		Ditolak: 0
	}
	for (const group of statusGroups) {
		if (group.status === Status.MENUNGGU) {
			statusTotals.Menunggu += group._count._all
		} else if (group.status === Status.DIPROSES) {
			statusTotals.Diproses += group._count._all
		} else if (group.status === Status.SELESAI) {
			statusTotals.Selesai += group._count._all
		} else if (group.status === Status.DITOLAK) {
			statusTotals.Ditolak += group._count._all
		}
	}
	const totalByStatus = Object.values(statusTotals).reduce(
		(total, value) => total + value,
		0
	)
	const statusData = (
		Object.entries(statusTotals) as [StatusPengaduan, number][]
	).map(([status, total]) => ({
		status,
		total,
		persen: totalByStatus === 0 ? 0 : Math.round((total / totalByStatus) * 100)
	}))

	const activities: Array<ActivityItem & { timestamp: number }> = []
	const pushActivity = (
		id: string,
		jenis: ActivityType,
		pesan: string,
		createdAt: Date
	) => {
		activities.push({
			id,
			jenis,
			pesan,
			waktu: relativeTime(createdAt, now),
			timestamp: createdAt.getTime()
		})
	}
	for (const item of newComplaints) {
		pushActivity(
			`complaint:${item.id}`,
			'pengaduanBaru',
			`Pengaduan baru ${item.id} masuk dari ${item.district.name}`,
			item.createdAt
		)
	}
	for (const item of respondedComplaints) {
		if (!item.lastResponseAt) continue
		pushActivity(
			`response:${item.complaintId}`,
			'verifikasi',
			`${item.complaint.department?.name ?? 'Petugas'} menindaklanjuti ${item.complaintId}`,
			item.lastResponseAt
		)
	}
	for (const item of finishedComplaints) {
		if (!item.finishedAt) continue
		pushActivity(
			`finished:${item.complaintId}`,
			'selesai',
			`${item.complaint.department?.name ?? 'Petugas'} menyelesaikan ${item.complaintId}`,
			item.finishedAt
		)
	}
	for (const user of newUsers) {
		pushActivity(
			`user:${user.id}`,
			'penggunaBaru',
			`Pengguna baru mendaftar: ${user.name}`,
			user.createdAt
		)
	}
	for (const row of activeRows) {
		const record: SlaComplaintRecord = {
			id: row.id,
			title: row.title,
			category: row.category,
			createdAt: row.createdAt,
			districtName: row.district.name,
			departmentId: row.departmentId,
			departmentName: row.department?.name ?? null,
			condition: row.condition
		}
		const overdueDays = getOverdueDays(record, now)
		if (overdueDays <= 0) continue
		const sla = getSlaRuleForCategory(row.category)
		const thresholdDays =
			row.condition?.status === Status.MENUNGGU && !row.condition.lastResponseAt
				? sla.responsHari
				: sla.selesaiHari
		pushActivity(
			`sla:${row.id}`,
			'melewatiSla',
			`${row.id} melewati batas SLA (+${overdueDays} hari)`,
			new Date(
				getComplaintStartDate(record).getTime() + thresholdDays * 86_400_000
			)
		)
	}
	activities.sort((first, second) => second.timestamp - first.timestamp)

	const data: AdminDashboardData = {
		ringkasan: [
			{
				id: 'total',
				label: 'Total pengaduan',
				value: totalComplaints,
				unit: 'pengaduan',
				delta: percentageChange(currentMonth.masuk, previousMonth.masuk),
				deltaUnit: '%',
				note: 'dari bulan lalu'
			},
			{
				id: 'aktif',
				label: 'Pengaduan aktif',
				value: activeRows.length,
				unit: 'pengaduan',
				delta: null,
				note: `${overdueCount} melewati SLA`
			},
			{
				id: 'selesaiBulanIni',
				label: 'Selesai bulan ini',
				value: currentMonth.selesai,
				unit: 'pengaduan',
				delta: percentageChange(currentMonth.selesai, previousMonth.selesai),
				deltaUnit: '%',
				note: 'dari bulan lalu'
			},
			{
				id: 'pengguna',
				label: 'Pengguna terdaftar',
				value: activeUsers,
				unit: 'pengguna',
				delta: monthUsers,
				deltaUnit: 'pengguna',
				note: 'pengguna baru bulan ini'
			}
		],
		trenPengaduan: trends,
		kategori: categoryData,
		kecamatan: districtData,
		distribusiStatus: statusData,
		aktivitasTerbaru: activities
			.slice(0, 5)
			.map(({ timestamp: _timestamp, ...item }) => item)
	}

	return {
		success: true as const,
		data
	}
}

export async function getAdminUsers() {
	const authorized = await requireAdmin()
	if (!authorized.success) return authorized

	const users = await db.user.findMany({
		orderBy: { createdAt: 'desc' },
		select: {
			id: true,
			name: true,
			email: true,
			role: true,
			isActive: true,
			createdAt: true
		}
	})

	return {
		success: true as const,
		currentUserId: authorized.userId,
		data: users.map((user) => ({
			id: user.id,
			nama: user.name,
			email: user.email,
			peran:
				user.role === 'ADMIN'
					? 'Admin'
					: user.role === 'OPD'
						? 'Petugas'
						: 'Masyarakat',
			aktif: user.isActive,
			bergabung: user.createdAt
				.toLocaleDateString('id-ID', {
					day: 'numeric',
					month: 'short',
					year: 'numeric'
				})
				.replaceAll('.', '')
		}))
	}
}

export async function updateAdminUserRole(input: {
	id: string
	role: 'OPD' | 'ADMIN' | 'PELAPOR'
}) {
	const authorized = await requireAdmin()
	if (!authorized.success) return authorized

	if (!['OPD', 'ADMIN', 'PELAPOR'].includes(input.role)) {
		return { success: false as const, error: 'Peran akun tidak valid' }
	}

	if (authorized.userId === input.id) {
		return {
			success: false as const,
			error:
				'Anda tidak dapat mengubah peran akun administrator yang sedang digunakan'
		}
	}

	await db.user.update({
		where: { id: input.id },
		data: { role: input.role as Role }
	})

	return { success: true as const }
}

export async function setAdminUserActive(input: {
	id: string
	isActive: boolean
}) {
	const authorized = await requireAdmin()
	if (!authorized.success) return authorized

	if (authorized.userId === input.id) {
		return {
			success: false as const,
			error:
				'Anda tidak dapat mengubah status akun administrator yang sedang digunakan'
		}
	}

	await db.user.update({
		where: { id: input.id },
		data: { isActive: input.isActive }
	})

	return { success: true as const }
}
