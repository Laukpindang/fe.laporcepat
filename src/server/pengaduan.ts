'use server'

import { headers } from 'next/headers'
import { Prisma } from '@/generated/prisma/client'
import { ActivityType, type Role, Status } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import {
	type ComplaintDetail,
	type ComplaintTimelineEntry,
	type CreateComplaintResult,
	createComplaintSchema,
	type MapDistrictPin,
	type MyComplaintItem,
	type MyComplaintSummary,
	type MyComplaintsResult,
	PENGADUAN_UI_STATUSES,
	type PengaduanUiStatus,
	type PublicComplaintItem,
	type PublicMapResult,
	type PublicStats,
	publicFeedSchema,
	type SlaInfo,
	type TCreateComplaintInput,
	type TPublicFeedInput,
	type TTrackComplaintInput,
	trackComplaintSchema
} from '@/schemas/pengaduan.schema'
import type { ActionResult } from '@/schemas/sla.schema'

const MS_PER_DAY = 1000 * 60 * 60 * 24
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const STAFF_ROLES: ReadonlySet<Role> = new Set(['ADMIN', 'OPD'])
/** Status yang boleh tampil di feed & peta publik (sudah diverifikasi petugas) */
const PUBLIC_STATUSES: PengaduanUiStatus[] = [
	'Diverifikasi',
	'Diproses',
	'Selesai'
]
const MAX_TICKET_RETRY = 5

// ==========================================
// Helpers
// ==========================================

interface SessionUser {
	userId: string
	role: Role
}

async function getSessionUser(): Promise<SessionUser | null> {
	const session = await auth.api.getSession({ headers: await headers() })
	if (!session?.user) return null
	return {
		userId: session.user.id,
		role: (session.user as { role?: Role }).role ?? 'PELAPOR'
	}
}

function failure(err: unknown, fallback: string) {
	return {
		success: false as const,
		error: err instanceof Error ? err.message : fallback
	}
}

interface ConditionRecord {
	status: Status
	lastResponseAt: Date | null
	createdAt: Date
	finishedAt: Date | null
}

function toUiStatus(condition: ConditionRecord | null): PengaduanUiStatus {
	switch (condition?.status ?? Status.MENUNGGU) {
		case Status.MENUNGGU:
			return condition?.lastResponseAt ? 'Diverifikasi' : 'Diterima'
		case Status.DIPROSES:
			return 'Diproses'
		case Status.SELESAI:
			return 'Selesai'
		case Status.DITOLAK:
			return 'Ditolak'
	}
}

function uiStatusWhere(status: PengaduanUiStatus): Prisma.ComplaintWhereInput {
	switch (status) {
		case 'Diterima':
			return {
				OR: [
					{ condition: null },
					{
						condition: { status: Status.MENUNGGU, lastResponseAt: null }
					}
				]
			}
		case 'Diverifikasi':
			return {
				condition: { status: Status.MENUNGGU, lastResponseAt: { not: null } }
			}
		case 'Diproses':
			return { condition: { status: Status.DIPROSES } }
		case 'Selesai':
			return { condition: { status: Status.SELESAI } }
		case 'Ditolak':
			return { condition: { status: Status.DITOLAK } }
	}
}

interface SlaRule {
	responsHari: number
	selesaiHari: number
	defaultOpd: string | null
}

async function loadSlaRules(): Promise<Map<string, SlaRule>> {
	const categories = await db.complaintCategory.findMany({
		select: {
			name: true,
			slaResponseDays: true,
			slaResolutionDays: true,
			defaultDepartment: { select: { name: true } }
		}
	})
	return new Map(
		categories.map((c) => [
			c.name.trim().toLowerCase(),
			{
				responsHari: c.slaResponseDays,
				selesaiHari: c.slaResolutionDays,
				defaultOpd: c.defaultDepartment?.name ?? null
			}
		])
	)
}

function findRule(
	rules: Map<string, SlaRule>,
	category: string
): SlaRule | null {
	return rules.get(category.trim().toLowerCase()) ?? null
}

function diffDays(start: Date, end: Date): number {
	return Math.max(0, (end.getTime() - start.getTime()) / MS_PER_DAY)
}

function computeSla(
	rule: SlaRule | null,
	createdAt: Date,
	condition: ConditionRecord | null,
	now: Date
): SlaInfo | null {
	if (!rule) return null

	const status = toUiStatus(condition)
	const startAt = condition?.createdAt ?? createdAt
	const closed = status === 'Selesai' || status === 'Ditolak'
	const endAt = closed ? (condition?.finishedAt ?? now) : now
	const batasHari = status === 'Diterima' ? rule.responsHari : rule.selesaiHari
	const terpakaiHari = Math.floor(diffDays(startAt, endAt))
	const sisaHari = Math.max(0, batasHari - terpakaiHari)
	const terlambatHari = Math.max(0, terpakaiHari - batasHari)

	let label: string
	if (status === 'Ditolak') {
		label = 'Ditutup'
	} else if (status === 'Selesai') {
		label =
			terlambatHari > 0 ? `Terlambat ${terlambatHari} hari` : 'Tepat waktu'
	} else if (terlambatHari > 0) {
		label = `Terlambat ${terlambatHari} hari`
	} else {
		label = sisaHari === 0 ? 'Batas hari ini' : `${sisaHari} hari lagi`
	}

	return {
		responsHari: rule.responsHari,
		selesaiHari: rule.selesaiHari,
		batasHari,
		terpakaiHari,
		sisaHari,
		terlambatHari,
		label
	}
}

function maskReporter(name: string, isAnonymous: boolean): string {
	return isAnonymous ? 'Pelapor Anonim' : name
}

function getWibParts(date: Date) {
	const shifted = new Date(date.getTime() + WIB_OFFSET_MS)
	return {
		year: shifted.getUTCFullYear(),
		month: shifted.getUTCMonth() + 1,
		day: shifted.getUTCDate()
	}
}

function todayWibYmd(now: Date): string {
	const { year, month, day } = getWibParts(now)
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function ticketPrefix(now: Date): string {
	const { year, month } = getWibParts(now)
	return `PGD-${String(year % 100).padStart(2, '0')}${String(month).padStart(2, '0')}-`
}

function parseCoordinates(
	value: string | null
): { latitude: number; longitude: number } | null {
	if (!value) return null
	const [lat, lng] = value.split(',').map((part) => Number(part.trim()))
	if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
	return { latitude: lat, longitude: lng }
}

function getPublicStoragePrefix(): string | null {
	const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
	const bucket = process.env.NEXT_PUBLIC_STORAGE_BUCKET
	if (!baseUrl || !bucket) return null
	return `${baseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${bucket}/`
}

const listSelect = {
	id: true,
	title: true,
	category: true,
	address: true,
	isAnonymous: true,
	createdAt: true,
	reporter: { select: { name: true } },
	district: { select: { name: true } },
	subDistrict: { select: { name: true } },
	department: { select: { name: true } },
	condition: {
		select: {
			status: true,
			lastResponseAt: true,
			createdAt: true,
			finishedAt: true
		}
	}
} satisfies Prisma.ComplaintSelect

type ListRow = Prisma.ComplaintGetPayload<{ select: typeof listSelect }>

function toPublicItem(
	row: ListRow,
	rules: Map<string, SlaRule>,
	now: Date
): PublicComplaintItem {
	const sla = computeSla(
		findRule(rules, row.category),
		row.createdAt,
		row.condition,
		now
	)
	return {
		id: row.id,
		judul: row.title,
		kategori: row.category,
		kecamatan: row.district.name,
		opd: row.department?.name ?? null,
		status: toUiStatus(row.condition),
		anonim: row.isAnonymous,
		pelapor: maskReporter(row.reporter.name, row.isAnonymous),
		tanggalMasuk: row.createdAt.toISOString(),
		sisaSla: sla?.label ?? '-'
	}
}

function emptyStatusCount(): Record<PengaduanUiStatus, number> {
	return Object.fromEntries(
		PENGADUAN_UI_STATUSES.map((status) => [status, 0])
	) as Record<PengaduanUiStatus, number>
}

// ==========================================
// Pembuatan pengaduan (warga)
// ==========================================

export async function createComplaint(
	input: TCreateComplaintInput
): Promise<ActionResult<CreateComplaintResult>> {
	const user = await getSessionUser()
	if (!user) {
		return {
			success: false,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}
	if (user.role !== 'PELAPOR') {
		return {
			success: false,
			error: 'Forbidden: hanya akun warga yang dapat membuat pengaduan'
		}
	}

	const parsed = createComplaintSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Data pengaduan tidak valid'
		}
	}
	const data = parsed.data
	const now = new Date()

	if (data.incidentDate > todayWibYmd(now)) {
		return {
			success: false,
			error: 'Tanggal kejadian tidak boleh melebihi hari ini'
		}
	}

	if (data.attachmentUrls.length > 0) {
		const prefix = getPublicStoragePrefix()
		if (!prefix) {
			return {
				success: false,
				error: 'Konfigurasi penyimpanan foto bukti belum diatur'
			}
		}
		if (data.attachmentUrls.some((url) => !url.startsWith(prefix))) {
			return {
				success: false,
				error: 'Lampiran harus berupa foto yang diunggah melalui LaporCepat'
			}
		}
	}

	try {
		const [category, subDistrict] = await Promise.all([
			db.complaintCategory.findFirst({
				where: { id: data.categoryId, isActive: true },
				select: {
					name: true,
					slaResponseDays: true,
					slaResolutionDays: true,
					defaultDepartment: { select: { name: true, isActive: true } }
				}
			}),
			db.subDistrict.findUnique({
				where: { id: data.subDistrictId },
				select: { districtId: true }
			})
		])

		if (!category) {
			return { success: false, error: 'Kategori pengaduan tidak ditemukan' }
		}
		if (!subDistrict || subDistrict.districtId !== data.districtId) {
			return {
				success: false,
				error: 'Desa/kelurahan tidak sesuai dengan kecamatan yang dipilih'
			}
		}

		const prefix = ticketPrefix(now)

		for (let attempt = 0; attempt < MAX_TICKET_RETRY; attempt += 1) {
			try {
				const id = await db.$transaction(async (tx) => {
					const last = await tx.complaint.findFirst({
						where: { id: { startsWith: prefix } },
						orderBy: { id: 'desc' },
						select: { id: true }
					})
					const lastSeq = last ? Number(last.id.slice(prefix.length)) : 0
					const ticketId = `${prefix}${String((Number.isFinite(lastSeq) ? lastSeq : 0) + 1).padStart(4, '0')}`

					await tx.complaint.create({
						data: {
							id: ticketId,
							category: category.name,
							title: data.title,
							description: data.description,
							address: data.address,
							coordinates: data.coordinates ?? null,
							incidentDate: new Date(`${data.incidentDate}T00:00:00+07:00`),
							attachmentUrls: data.attachmentUrls,
							isAnonymous: data.isAnonymous,
							reporterId: user.userId,
							districtId: data.districtId,
							subDistrictId: data.subDistrictId,
							condition: {
								create: { status: Status.MENUNGGU }
							},
							histories: {
								create: {
									actorId: user.userId,
									activityType: ActivityType.DITERIMA,
									note: `Laporan diterima sistem dengan nomor tiket ${ticketId}.`
								}
							}
						}
					})

					return ticketId
				})

				const opdAktif = category.defaultDepartment?.isActive
					? category.defaultDepartment.name
					: null

				return {
					success: true,
					data: {
						id,
						kategori: category.name,
						opdTujuan: opdAktif,
						anonim: data.isAnonymous,
						slaResponsHari: category.slaResponseDays,
						slaSelesaiHari: category.slaResolutionDays
					}
				}
			} catch (err: unknown) {
				const isTicketConflict =
					err instanceof Prisma.PrismaClientKnownRequestError &&
					err.code === 'P2002'
				if (!isTicketConflict) throw err
			}
		}

		return {
			success: false,
			error: 'Gagal membuat nomor tiket, silakan coba lagi'
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal mengirim pengaduan')
	}
}

// ==========================================
// Endpoint publik (lacak tiket, feed, peta, statistik)
// ==========================================

export async function trackComplaint(
	input: TTrackComplaintInput
): Promise<ActionResult<PublicComplaintItem[]>> {
	const parsed = trackComplaintSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Kata kunci tidak valid'
		}
	}
	const { query, limit } = parsed.data

	try {
		const contains = { contains: query, mode: 'insensitive' as const }
		const [rows, rules] = await Promise.all([
			db.complaint.findMany({
				where: {
					OR: [
						{ id: { equals: query, mode: 'insensitive' } },
						{ id: contains },
						{ title: contains },
						{ category: contains },
						{ district: { name: contains } }
					]
				},
				orderBy: { createdAt: 'desc' },
				take: limit,
				select: listSelect
			}),
			loadSlaRules()
		])

		const now = new Date()
		const exact = query.toLowerCase()
		const items = rows
			.map((row) => toPublicItem(row, rules, now))
			.sort(
				(a, b) =>
					Number(b.id.toLowerCase() === exact) -
					Number(a.id.toLowerCase() === exact)
			)

		return { success: true, data: items }
	} catch (err: unknown) {
		return failure(err, 'Gagal melacak pengaduan')
	}
}

export async function getPublicFeed(
	input: TPublicFeedInput = {}
): Promise<ActionResult<PublicComplaintItem[]>> {
	const parsed = publicFeedSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Filter feed tidak valid'
		}
	}
	const { status, districtId, limit } = parsed.data
	if (status && !PUBLIC_STATUSES.includes(status)) {
		return { success: true, data: [] }
	}
	const statuses = status ? [status] : PUBLIC_STATUSES

	try {
		const [rows, rules] = await Promise.all([
			db.complaint.findMany({
				where: {
					AND: [
						{ OR: statuses.map(uiStatusWhere) },
						...(districtId ? [{ districtId }] : [])
					]
				},
				orderBy: { createdAt: 'desc' },
				take: limit,
				select: listSelect
			}),
			loadSlaRules()
		])

		const now = new Date()
		return {
			success: true,
			data: rows.map((row) => toPublicItem(row, rules, now))
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat laporan publik')
	}
}

export async function getPublicMap(): Promise<ActionResult<PublicMapResult>> {
	try {
		const [totalKecamatan, rows] = await Promise.all([
			db.district.count(),
			db.complaint.findMany({
				where: {
					coordinates: { not: null },
					OR: PUBLIC_STATUSES.map(uiStatusWhere)
				},
				select: {
					coordinates: true,
					districtId: true,
					district: { select: { name: true } },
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
		])

		const grouped = new Map<
			string,
			MapDistrictPin & { latSum: number; lngSum: number }
		>()
		for (const row of rows) {
			const coords = parseCoordinates(row.coordinates)
			if (!coords) continue
			const pin = grouped.get(row.districtId) ?? {
				districtId: row.districtId,
				kecamatan: row.district.name,
				latitude: 0,
				longitude: 0,
				total: 0,
				perStatus: emptyStatusCount(),
				latSum: 0,
				lngSum: 0
			}
			pin.total += 1
			pin.latSum += coords.latitude
			pin.lngSum += coords.longitude
			pin.perStatus[toUiStatus(row.condition)] += 1
			grouped.set(row.districtId, pin)
		}

		const pins: MapDistrictPin[] = Array.from(grouped.values())
			.map(({ latSum, lngSum, ...pin }) => ({
				...pin,
				latitude: latSum / pin.total,
				longitude: lngSum / pin.total
			}))
			.sort((a, b) => b.total - a.total)

		return { success: true, data: { totalKecamatan, pins } }
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat peta pengaduan')
	}
}

export async function getPublicStats(): Promise<ActionResult<PublicStats>> {
	try {
		const [
			totalPengaduan,
			totalKecamatan,
			activeDistricts,
			finished,
			responded,
			rules
		] = await Promise.all([
			db.complaint.count(),
			db.district.count(),
			db.complaint.findMany({
				distinct: ['districtId'],
				select: { districtId: true }
			}),
			db.complaint.findMany({
				where: { condition: { status: Status.SELESAI } },
				select: {
					category: true,
					createdAt: true,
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
			db.complaintCondition.findMany({
				where: { lastResponseAt: { not: null } },
				select: { createdAt: true, lastResponseAt: true }
			}),
			loadSlaRules()
		])

		const now = new Date()
		const evaluated = finished
			.map((row) =>
				computeSla(
					findRule(rules, row.category),
					row.createdAt,
					row.condition,
					now
				)
			)
			.filter((sla): sla is SlaInfo => sla !== null)
		const onTime = evaluated.filter((sla) => sla.terlambatHari === 0).length

		// Abaikan data tidak konsisten (waktu respons sebelum pengaduan dibuat)
		const responseDays = responded
			.filter(
				(row) =>
					row.lastResponseAt &&
					row.lastResponseAt.getTime() >= row.createdAt.getTime()
			)
			.map((row) => diffDays(row.createdAt, row.lastResponseAt as Date))
		const avgResponse =
			responseDays.length > 0
				? Math.round(
						(responseDays.reduce((sum, days) => sum + days, 0) /
							responseDays.length) *
							10
					) / 10
				: null

		return {
			success: true,
			data: {
				totalPengaduan,
				totalDitangani: finished.length,
				persenSesuaiSla:
					evaluated.length > 0
						? Math.round((onTime / evaluated.length) * 100)
						: null,
				rataRataResponsHari: avgResponse,
				totalKecamatan,
				kecamatanAktif: activeDistricts.length
			}
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat statistik pengaduan')
	}
}

// ==========================================
// Pengaduan milik warga (daftar, KPI, detail)
// ==========================================

function summarize(
	items: Array<{ status: PengaduanUiStatus; sisaSla: string }>
): MyComplaintSummary {
	const perStatus = emptyStatusCount()
	for (const item of items) perStatus[item.status] += 1
	const selesai = perStatus.Selesai
	const selesaiTepatWaktu = items.filter(
		(item) => item.status === 'Selesai' && item.sisaSla === 'Tepat waktu'
	).length

	return {
		total: items.length,
		perStatus,
		selesai,
		selesaiTepatWaktu,
		persenTepatWaktu:
			selesai > 0 ? Math.round((selesaiTepatWaktu / selesai) * 100) : null
	}
}

async function loadMyItems(userId: string): Promise<MyComplaintItem[]> {
	const [rows, rules] = await Promise.all([
		db.complaint.findMany({
			where: { reporterId: userId },
			orderBy: { createdAt: 'desc' },
			select: listSelect
		}),
		loadSlaRules()
	])
	const now = new Date()
	return rows.map((row) => ({
		...toPublicItem(row, rules, now),
		pelapor: row.reporter.name,
		desa: row.subDistrict.name,
		alamat: row.address
	}))
}

export async function getMyComplaints(): Promise<
	ActionResult<MyComplaintsResult>
> {
	const user = await getSessionUser()
	if (!user) {
		return {
			success: false,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}

	try {
		const items = await loadMyItems(user.userId)
		return { success: true, data: { items, ringkasan: summarize(items) } }
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat pengaduan Anda')
	}
}

export async function getMyComplaintSummary(): Promise<
	ActionResult<MyComplaintSummary>
> {
	const user = await getSessionUser()
	if (!user) {
		return {
			success: false,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}

	try {
		const items = await loadMyItems(user.userId)
		return { success: true, data: summarize(items) }
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat ringkasan laporan')
	}
}

const HISTORY_STATUS: Record<ActivityType, ComplaintTimelineEntry['status']> = {
	DITERIMA: 'Diterima',
	VERIFIKASI: 'Diverifikasi',
	DISPOSISI: 'Diproses',
	KLARIFIKASI: 'Klarifikasi',
	PENOLAKAN: 'Ditolak',
	SELESAI: 'Selesai'
}

export async function getComplaintDetail(
	complaintId: string
): Promise<ActionResult<ComplaintDetail>> {
	const id = typeof complaintId === 'string' ? complaintId.trim() : ''
	if (!id) {
		return { success: false, error: 'Nomor tiket wajib diisi' }
	}

	try {
		const [user, complaint, rules] = await Promise.all([
			getSessionUser(),
			db.complaint.findUnique({
				where: { id },
				select: {
					...listSelect,
					description: true,
					coordinates: true,
					incidentDate: true,
					attachmentUrls: true,
					updatedAt: true,
					reporterId: true,
					rejection: {
						select: {
							reason: true,
							description: true,
							isActive: true,
							createdAt: true
						}
					},
					histories: {
						orderBy: { createdAt: 'asc' },
						select: {
							id: true,
							activityType: true,
							note: true,
							createdAt: true,
							actor: { select: { role: true } }
						}
					}
				}
			}),
			loadSlaRules()
		])

		if (!complaint) {
			return { success: false, error: 'Pengaduan tidak ditemukan' }
		}

		const isOwner = user?.userId === complaint.reporterId
		const canSeePrivate = isOwner || (user ? STAFF_ROLES.has(user.role) : false)
		const status = toUiStatus(complaint.condition)
		const opd = complaint.department?.name ?? null
		const rejection = complaint.rejection?.isActive ? complaint.rejection : null

		const linimasa: ComplaintTimelineEntry[] = []
		const createdHistory = complaint.histories.find(
			(h) => h.activityType === ActivityType.DITERIMA
		)
		linimasa.push({
			id: createdHistory?.id ?? `${complaint.id}:diterima`,
			status: 'Diterima',
			waktu: complaint.createdAt.toISOString(),
			catatan:
				createdHistory?.note ??
				`Laporan diterima sistem dengan nomor tiket ${complaint.id}.`
		})
		for (const h of complaint.histories) {
			if (h.activityType === ActivityType.DITERIMA) continue
			const isClarification = h.activityType === ActivityType.KLARIFIKASI
			linimasa.push({
				id: h.id,
				status: HISTORY_STATUS[h.activityType],
				waktu: h.createdAt.toISOString(),
				catatan:
					isClarification && !canSeePrivate
						? 'Petugas meminta klarifikasi tambahan kepada pelapor.'
						: h.note
			})
		}

		// Data lama tanpa riwayat: lengkapi dari kondisi pengaduan terkini
		const hasStatus = (s: PengaduanUiStatus) =>
			linimasa.some((entry) => entry.status === s)
		const lastResponseAt = complaint.condition?.lastResponseAt ?? null
		const finishedAt = complaint.condition?.finishedAt ?? null
		if (
			status === 'Diverifikasi' &&
			!hasStatus('Diverifikasi') &&
			lastResponseAt
		) {
			linimasa.push({
				id: `${complaint.id}:diverifikasi`,
				status: 'Diverifikasi',
				waktu: lastResponseAt.toISOString(),
				catatan: 'Laporan telah ditinjau petugas verifikator.'
			})
		}
		if (status === 'Diproses' && !hasStatus('Diproses')) {
			linimasa.push({
				id: `${complaint.id}:diproses`,
				status: 'Diproses',
				waktu: (lastResponseAt ?? complaint.updatedAt).toISOString(),
				catatan: `Didisposisikan dan ditindaklanjuti oleh ${opd ?? 'OPD terkait'}.`
			})
		}
		if (status === 'Selesai' && !hasStatus('Selesai')) {
			linimasa.push({
				id: `${complaint.id}:selesai`,
				status: 'Selesai',
				waktu: (finishedAt ?? complaint.updatedAt).toISOString(),
				catatan: `Penanganan pengaduan diselesaikan oleh ${opd ?? 'OPD terkait'}.`
			})
		}
		if (status === 'Ditolak' && !hasStatus('Ditolak')) {
			linimasa.push({
				id: `${complaint.id}:ditolak`,
				status: 'Ditolak',
				waktu: (
					rejection?.createdAt ??
					finishedAt ??
					complaint.updatedAt
				).toISOString(),
				catatan: rejection
					? `${rejection.reason}: ${rejection.description}`
					: 'Laporan dinyatakan tidak valid oleh verifikator.'
			})
		}

		const lastStaffHistory = [...complaint.histories]
			.reverse()
			.find(
				(h) =>
					STAFF_ROLES.has(h.actor.role) &&
					(canSeePrivate || h.activityType !== ActivityType.KLARIFIKASI)
			)
		const tanggapan = lastStaffHistory
			? {
					petugas:
						(lastStaffHistory.activityType === ActivityType.DISPOSISI ||
							lastStaffHistory.activityType === ActivityType.SELESAI) &&
						opd
							? opd
							: 'Petugas Verifikasi',
					waktu: lastStaffHistory.createdAt.toISOString(),
					isi: lastStaffHistory.note
				}
			: rejection
				? {
						petugas: 'Petugas Verifikasi',
						waktu: rejection.createdAt.toISOString(),
						isi: `${rejection.reason}: ${rejection.description}`
					}
				: null

		return {
			success: true,
			data: {
				id: complaint.id,
				isOwner,
				judul: complaint.title,
				kategori: complaint.category,
				deskripsi: complaint.description,
				alamat: complaint.address,
				koordinat: complaint.coordinates,
				kecamatan: complaint.district.name,
				desa: complaint.subDistrict.name,
				opd,
				status,
				anonim: complaint.isAnonymous,
				pelapor: canSeePrivate
					? complaint.reporter.name
					: maskReporter(complaint.reporter.name, complaint.isAnonymous),
				tanggalMasuk: complaint.createdAt.toISOString(),
				tanggalKejadian: complaint.incidentDate.toISOString(),
				lampiran: complaint.attachmentUrls,
				sla: computeSla(
					findRule(rules, complaint.category),
					complaint.createdAt,
					complaint.condition,
					new Date()
				),
				linimasa,
				tanggapan
			}
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat detail pengaduan')
	}
}
