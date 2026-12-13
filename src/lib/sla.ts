import { type PengaduanKategori, SLA_STANDAR } from '@/const/pengaduan'
import type { Status } from '@/generated/prisma/enums'

const MS_PER_DAY = 1000 * 60 * 60 * 24

// Fallback in case Complaint.category is 'Lainnya' or an unexpected string
const DEFAULT_SLA_TARGET = {
	responsHari: 2,
	selesaiHari: 14
}

export function getSlaTarget(category: string): {
	responsHari: number
	selesaiHari: number
} {
	if (category in SLA_STANDAR) {
		return SLA_STANDAR[category as PengaduanKategori]
	}
	return DEFAULT_SLA_TARGET
}

export function diffInDays(start: Date, end: Date): number {
	const diffMs = end.getTime() - start.getTime()
	return Math.max(0, diffMs / MS_PER_DAY)
}

export function roundOneDecimal(value: number): number {
	return Math.round(value * 10) / 10
}

export function getOverdueDays(
	params: {
		category: string
		createdAt: Date
		status: Status
		lastResponseAt: Date | null
	},
	now: Date = new Date()
): number {
	if (params.status === 'SELESAI' || params.status === 'DITOLAK') {
		return 0
	}

	const target = getSlaTarget(params.category)
	const elapsedDays = diffInDays(params.createdAt, now)

	const deadlineDays =
		params.status === 'MENUNGGU' && !params.lastResponseAt
			? target.responsHari
			: target.selesaiHari

	const overdue = elapsedDays - deadlineDays
	return overdue > 0 ? Math.ceil(overdue) : 0
}

export function isResolvedOnTime(params: {
	category: string
	createdAt: Date
	finishedAt: Date | null
}): boolean | null {
	if (!params.finishedAt) {
		return null
	}

	const target = getSlaTarget(params.category)
	const resolutionDays = diffInDays(params.createdAt, params.finishedAt)

	return resolutionDays <= target.selesaiHari
}