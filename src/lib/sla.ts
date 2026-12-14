import { type PengaduanKategori, SLA_STANDAR } from '@/const/pengaduan'
import type { Status } from '@/generated/prisma/enums'
import type {
	OpdPerformance,
	OverdueComplaint,
	OverdueComplaintsResult,
	SlaMonitoringData,
	SlaStandard,
	SlaSummaryItem,
	SlaTrendPoint
} from '@/schemas/sla.schema'

export interface SlaComplaintRecord {
	id: string
	title: string
	category: string
	createdAt: Date
	districtName: string
	departmentId: string | null
	departmentName: string | null
	condition: {
		status: Status
		lastResponseAt: Date | null
		createdAt: Date
		finishedAt: Date | null
	} | null
}

export interface SlaDepartmentRecord {
	id: string
	name: string
}

export interface MonthWindow {
	year: number
	monthIndex: number
	bulan: string
	start: Date
	end: Date
}

const MS_PER_DAY = 1000 * 60 * 60 * 24
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000

const DEFAULT_SLA_RULE = {
	responsHari: 2,
	selesaiHari: 14
} as const

const INDONESIAN_MONTHS_SHORT = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'Mei',
	'Jun',
	'Jul',
	'Agu',
	'Sep',
	'Okt',
	'Nov',
	'Des'
] as const

const SLA_STANDAR_LOWERCASE_MAP = new Map<
	string,
	{ responsHari: number; selesaiHari: number }
>(
	Object.entries(SLA_STANDAR).map(([kategori, rule]) => [
		kategori.toLowerCase(),
		rule
	])
)

export function roundTo(value: number, decimals = 1): number {
	const factor = 10 ** decimals
	const rounded = Math.round(value * factor) / factor
	return Object.is(rounded, -0) ? 0 : rounded
}

export function diffDays(start: Date, end: Date): number {
	const diffMs = end.getTime() - start.getTime()
	if (diffMs <= 0) return 0
	return diffMs / MS_PER_DAY
}

export function getSlaRuleForCategory(category: string): {
	responsHari: number
	selesaiHari: number
} {
	const direct = SLA_STANDAR[category as PengaduanKategori]
	if (direct) return direct

	const normalized = SLA_STANDAR_LOWERCASE_MAP.get(
		category.trim().toLowerCase()
	)
	if (normalized) return normalized

	return DEFAULT_SLA_RULE
}

export function getAllSlaStandards(): SlaStandard[] {
	return Object.entries(SLA_STANDAR).map(([kategori, rule]) => ({
		kategori,
		responsHari: rule.responsHari,
		selesaiHari: rule.selesaiHari
	}))
}

function getWibDateParts(date: Date): {
	year: number
	monthIndex: number
	day: number
} {
	const shifted = new Date(date.getTime() + WIB_OFFSET_MS)
	return {
		year: shifted.getUTCFullYear(),
		monthIndex: shifted.getUTCMonth(),
		day: shifted.getUTCDate()
	}
}

export function formatWibDateYmd(date: Date): string {
	const { year, monthIndex, day } = getWibDateParts(date)
	const month = String(monthIndex + 1).padStart(2, '0')
	const dayStr = String(day).padStart(2, '0')
	return `${year}-${month}-${dayStr}`
}

export function getTodayWibDate(now: Date = new Date()): string {
	return formatWibDateYmd(now)
}

export function diffCalendarDaysYmd(startYmd: string, endYmd: string): number {
	const [y1, m1, d1] = startYmd.split('-').map(Number)
	const [y2, m2, d2] = endYmd.split('-').map(Number)
	if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0

	const utc1 = Date.UTC(y1, m1 - 1, d1)
	const utc2 = Date.UTC(y2, m2 - 1, d2)
	return Math.round((utc2 - utc1) / MS_PER_DAY)
}

export function getMonthWindow(year: number, monthIndex: number): MonthWindow {
	const normalizedDate = new Date(Date.UTC(year, monthIndex, 1))
	const normalizedYear = normalizedDate.getUTCFullYear()
	const normalizedMonth = normalizedDate.getUTCMonth()

	return {
		year: normalizedYear,
		monthIndex: normalizedMonth,
		bulan: INDONESIAN_MONTHS_SHORT[normalizedMonth],
		start: new Date(
			Date.UTC(normalizedYear, normalizedMonth, 1) - WIB_OFFSET_MS
		),
		end: new Date(
			Date.UTC(normalizedYear, normalizedMonth + 1, 1) - WIB_OFFSET_MS
		)
	}
}

export function getRecentMonthWindows(
	referenceDate: Date,
	months: number
): MonthWindow[] {
	const { year: refYear, monthIndex: refMonth } = getWibDateParts(referenceDate)
	const windows: MonthWindow[] = []

	for (let offset = months - 1; offset >= 0; offset -= 1) {
		windows.push(getMonthWindow(refYear, refMonth - offset))
	}

	return windows
}

export function getComplaintStatus(record: SlaComplaintRecord): Status {
	return record.condition?.status ?? 'MENUNGGU'
}

export function isComplaintActive(record: SlaComplaintRecord): boolean {
	const status = getComplaintStatus(record)
	return status === 'MENUNGGU' || status === 'DIPROSES'
}

export function getComplaintStartDate(record: SlaComplaintRecord): Date {
	return record.condition?.createdAt ?? record.createdAt
}

export function getOverdueDays(
	record: SlaComplaintRecord,
	referenceDate: Date
): number {
	if (!isComplaintActive(record)) return 0

	const status = getComplaintStatus(record)
	const rule = getSlaRuleForCategory(record.category)
	const startAt = getComplaintStartDate(record)
	const elapsedDays = diffDays(startAt, referenceDate)
	const thresholdDays =
		status === 'MENUNGGU' && !record.condition?.lastResponseAt
			? rule.responsHari
			: rule.selesaiHari

	if (elapsedDays <= thresholdDays) return 0
	return Math.max(1, Math.ceil(elapsedDays - thresholdDays))
}

export function isComplaintCompliant(
	record: SlaComplaintRecord,
	referenceDate: Date
): boolean | null {
	const status = getComplaintStatus(record)

	if (status === 'DITOLAK') return null

	if (status === 'SELESAI') {
		const finishedAt = record.condition?.finishedAt
		if (!finishedAt) return null
		const rule = getSlaRuleForCategory(record.category)
		const resolutionDays = diffDays(getComplaintStartDate(record), finishedAt)
		return resolutionDays <= rule.selesaiHari
	}

	return getOverdueDays(record, referenceDate) === 0
}

interface PeriodMetrics {
	evaluatedCount: number
	compliantCount: number
	compliancePercent: number
	responseCount: number
	avgResponseDays: number
	resolutionCount: number
	avgResolutionDays: number
}

function computePeriodMetrics(
	records: SlaComplaintRecord[],
	evaluationDate: Date
): PeriodMetrics {
	let evaluatedCount = 0
	let compliantCount = 0
	let responseCount = 0
	let responseSum = 0
	let resolutionCount = 0
	let resolutionSum = 0

	for (const record of records) {
		const startAt = getComplaintStartDate(record)
		const compliant = isComplaintCompliant(record, evaluationDate)

		if (compliant !== null) {
			evaluatedCount += 1
			if (compliant) compliantCount += 1
		}

		if (record.condition?.lastResponseAt) {
			responseCount += 1
			responseSum += diffDays(startAt, record.condition.lastResponseAt)
		}

		if (
			getComplaintStatus(record) === 'SELESAI' &&
			record.condition?.finishedAt
		) {
			resolutionCount += 1
			resolutionSum += diffDays(startAt, record.condition.finishedAt)
		}
	}

	return {
		evaluatedCount,
		compliantCount,
		compliancePercent:
			evaluatedCount > 0
				? Math.round((compliantCount / evaluatedCount) * 100)
				: 0,
		responseCount,
		avgResponseDays:
			responseCount > 0 ? roundTo(responseSum / responseCount, 1) : 0,
		resolutionCount,
		avgResolutionDays:
			resolutionCount > 0 ? roundTo(resolutionSum / resolutionCount, 1) : 0
	}
}

function filterByWindow(
	records: SlaComplaintRecord[],
	window: MonthWindow
): SlaComplaintRecord[] {
	const startMs = window.start.getTime()
	const endMs = window.end.getTime()

	return records.filter((record) => {
		const createdMs = record.createdAt.getTime()
		return createdMs >= startMs && createdMs < endMs
	})
}

export function buildOverdueComplaints(
	records: SlaComplaintRecord[],
	referenceDate: Date,
	limit: number
): OverdueComplaintsResult {
	let totalActive = 0
	const overdueAll: Array<OverdueComplaint & { createdAtMs: number }> = []

	for (const record of records) {
		if (!isComplaintActive(record)) continue
		totalActive += 1

		const terlambatHari = getOverdueDays(record, referenceDate)
		if (terlambatHari > 0) {
			overdueAll.push({
				id: record.id,
				judul: record.title,
				kategori: record.category,
				kecamatan: record.districtName,
				opd: record.departmentName ?? 'Belum didisposisi',
				status: getComplaintStatus(record),
				terlambatHari,
				createdAt: record.createdAt.toISOString(),
				createdAtMs: record.createdAt.getTime()
			})
		}
	}

	overdueAll.sort((a, b) => {
		if (b.terlambatHari !== a.terlambatHari) {
			return b.terlambatHari - a.terlambatHari
		}
		return a.createdAtMs - b.createdAtMs
	})

	const items: OverdueComplaint[] = overdueAll
		.slice(0, limit)
		.map(({ createdAtMs: _createdAtMs, ...item }) => item)

	return {
		items,
		totalOverdue: overdueAll.length,
		totalActive
	}
}

export function buildSlaMonitoringData(params: {
	complaints: SlaComplaintRecord[]
	departments: SlaDepartmentRecord[]
	months: number
	referenceDate: Date
	overdueLimit: number
}): SlaMonitoringData {
	const { complaints, departments, months, referenceDate, overdueLimit } =
		params

	const { year: refYear, monthIndex: refMonth } = getWibDateParts(referenceDate)

	const currentMonthWindow = getMonthWindow(refYear, refMonth)
	const previousMonthWindow = getMonthWindow(refYear, refMonth - 1)
	const trendWindows = getRecentMonthWindows(referenceDate, months)

	const currentMonthRecords = filterByWindow(complaints, currentMonthWindow)
	const previousMonthRecords = filterByWindow(complaints, previousMonthWindow)

	const currentMetrics = computePeriodMetrics(
		currentMonthRecords,
		referenceDate
	)
	const previousMetrics = computePeriodMetrics(
		previousMonthRecords,
		referenceDate
	)

	const overdueSummary = buildOverdueComplaints(
		complaints,
		referenceDate,
		overdueLimit
	)

	const complianceDelta =
		currentMetrics.evaluatedCount > 0 && previousMetrics.evaluatedCount > 0
			? currentMetrics.compliancePercent - previousMetrics.compliancePercent
			: null

	const responseDelta =
		currentMetrics.responseCount > 0 && previousMetrics.responseCount > 0
			? roundTo(
					currentMetrics.avgResponseDays - previousMetrics.avgResponseDays,
					1
				)
			: null

	const resolutionDelta =
		currentMetrics.resolutionCount > 0 && previousMetrics.resolutionCount > 0
			? roundTo(
					currentMetrics.avgResolutionDays - previousMetrics.avgResolutionDays,
					1
				)
			: null

	const ringkasan: SlaSummaryItem[] = [
		{
			id: 'kepatuhan',
			label: 'Kepatuhan SLA',
			value: currentMetrics.compliancePercent,
			unit: '%',
			delta: complianceDelta,
			deltaUnit: '%'
		},
		{
			id: 'waktuRespons',
			label: 'Rata-rata waktu respons',
			value: currentMetrics.avgResponseDays,
			unit: 'hari',
			delta: responseDelta,
			deltaUnit: 'hari'
		},
		{
			id: 'waktuPenyelesaian',
			label: 'Rata-rata waktu penyelesaian',
			value: currentMetrics.avgResolutionDays,
			unit: 'hari',
			delta: resolutionDelta,
			deltaUnit: 'hari'
		},
		{
			id: 'melewatiBatas',
			label: 'Melewati batas SLA',
			value: overdueSummary.totalOverdue,
			unit: 'pengaduan',
			delta: null,
			note: `dari ${overdueSummary.totalActive} pengaduan aktif`
		}
	]

	const trenKepatuhan: SlaTrendPoint[] = trendWindows.map((window) => {
		const windowRecords = filterByWindow(complaints, window)
		const metrics = computePeriodMetrics(windowRecords, referenceDate)

		return {
			bulan: window.bulan,
			tahun: window.year,
			bulanAngka: window.monthIndex + 1,
			persen: metrics.compliancePercent,
			totalDievaluasi: metrics.evaluatedCount,
			tepatWaktu: metrics.compliantCount
		}
	})

	const complaintsByDepartment = new Map<string, SlaComplaintRecord[]>()
	for (const record of currentMonthRecords) {
		if (!record.departmentId) continue
		const list = complaintsByDepartment.get(record.departmentId) ?? []
		list.push(record)
		complaintsByDepartment.set(record.departmentId, list)
	}

	const departmentMap = new Map<string, string>()
	for (const department of departments) {
		departmentMap.set(department.id, department.name)
	}
	for (const record of currentMonthRecords) {
		if (record.departmentId && !departmentMap.has(record.departmentId)) {
			departmentMap.set(
				record.departmentId,
				record.departmentName ?? 'OPD Tidak Diketahui'
			)
		}
	}

	const kinerjaOpd: OpdPerformance[] = Array.from(departmentMap.entries())
		.map(([departmentId, opd]) => {
			const deptRecords = complaintsByDepartment.get(departmentId) ?? []
			const nonRejectedRecords = deptRecords.filter(
				(record) => getComplaintStatus(record) !== 'DITOLAK'
			)
			const metrics = computePeriodMetrics(nonRejectedRecords, referenceDate)

			return {
				departmentId,
				opd,
				ditangani: nonRejectedRecords.length,
				selesai: metrics.resolutionCount,
				rataRataSelesaiHari: metrics.avgResolutionDays,
				tepatWaktuPersen: metrics.compliancePercent
			}
		})
		.sort((a, b) => {
			if (b.tepatWaktuPersen !== a.tepatWaktuPersen) {
				return b.tepatWaktuPersen - a.tepatWaktuPersen
			}
			if (b.ditangani !== a.ditangani) {
				return b.ditangani - a.ditangani
			}
			return a.opd.localeCompare(b.opd, 'id-ID')
		})

	const periodeLabel = `${currentMonthWindow.bulan} ${currentMonthWindow.year} (${months} Bulan)`

	return {
		periodeLabel,
		ringkasan,
		totalPengaduanAktif: overdueSummary.totalActive,
		trenKepatuhan,
		standarSla: getAllSlaStandards(),
		kinerjaOpd,
		melewatiBatas: overdueSummary.items
	}
}
