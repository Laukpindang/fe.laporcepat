'use server'

import { headers } from 'next/headers'
import type { Pengaduan, Status_pengaduan } from '@/const/pengaduan'
import type { Prisma } from '@/generated/prisma/client'
import { ActivityType, Priority, Status } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import {
	diffDays,
	getComplaintStartDate,
	getOverdueDays,
	getSlaRuleForCategory,
	getTodayWibDate,
	isComplaintCompliant,
	roundTo,
	type SlaComplaintRecord
} from '@/lib/sla'
import {
	createComplaintSchema,
	type DetailPengaduan,
	type LacakPengaduan,
	type PengaduanPublik,
	type PetaKecamatan,
	publicFeedSchema,
	type RingkasanPengaduan,
	type StatistikPublik,
	type StatusLinimasa,
	type TCreateComplaint,
	type TPublicFeedInput
} from '@/schemas/pengaduan.schema'
import type { ActionResult } from '@/schemas/sla.schema'

const STATUS_LABEL: Record<Status, Status_pengaduan> = {
	MENUNGGU: 'Diterima',
	DIPROSES: 'Diproses',
	SELESAI: 'Selesai',
	DITOLAK: 'Ditolak'
}

const LINIMASA_LABEL: Record<ActivityType, StatusLinimasa> = {
	DITERIMA: 'Diterima',
	VERIFIKASI: 'Diverifikasi',
	DISPOSISI: 'Diproses',
	KLARIFIKASI: 'Klarifikasi',
	PENOLAKAN: 'Ditolak',
	SELESAI: 'Selesai'
}

// Hanya laporan yang sudah lolos verifikasi yang tampil di peta/feed publik
const STATUS_PUBLIK: Status[] = [Status.DIPROSES, Status.SELESAI]

const complaintInclude = {
	district: true,
	subDistrict: true,
	department: true,
	condition: true,
	reporter: { select: { name: true } },
	histories: { orderBy: { createdAt: 'asc' } }
} satisfies Prisma.ComplaintInclude

type ComplaintRow = Prisma.ComplaintGetPayload<{
	include: typeof complaintInclude
}>

function formatTanggal(date: Date) {
	return date.toLocaleDateString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'Asia/Jakarta'
	})
}

function formatWaktu(date: Date) {
	return date.toLocaleString('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		timeZone: 'Asia/Jakarta'
	})
}

function toSlaRecord(
	row: Omit<ComplaintRow, 'subDistrict' | 'reporter' | 'histories'>
): SlaComplaintRecord {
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

function getSisaSla(record: SlaComplaintRecord, now: Date) {
	const status = record.condition?.status
	if (status === Status.DITOLAK) return '-'
	if (status === Status.SELESAI) {
		return isComplaintCompliant(record, now) ? 'Tepat waktu' : 'Melewati SLA'
	}

	const terlambat = getOverdueDays(record, now)
	if (terlambat > 0) return `Terlambat ${terlambat} hari`

	const { selesaiHari } = getSlaRuleForCategory(record.category)
	const terpakai = diffDays(getComplaintStartDate(record), now)
	return `${Math.ceil(selesaiHari - terpakai)} hari lagi`
}

function toPengaduan(row: ComplaintRow, now: Date): Pengaduan {
	return {
		id: row.id,
		judul: row.title,
		lokasi: row.address,
		status: STATUS_LABEL[row.condition?.status ?? Status.MENUNGGU],
		kategori: row.category,
		kecamatan: row.district.name,
		opd: row.department?.name ?? 'Belum didisposisi',
		anonim: row.isAnonymous,
		tanggal: formatTanggal(row.createdAt),
		sisaSla: getSisaSla(toSlaRecord(row), now)
	}
}

function toPengaduanPublik(row: ComplaintRow, now: Date): PengaduanPublik {
	const { lokasi: _lokasi, ...data } = toPengaduan(row, now)
	return { ...data, pelapor: row.isAnonymous ? 'Anonim' : row.reporter.name }
}

async function requirePelapor(): Promise<ActionResult<{ userId: string }>> {
	const session = await auth.api.getSession({ headers: await headers() })

	if (!session?.user) {
		return {
			success: false,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}
	if (session.user.role !== 'PELAPOR') {
		return { success: false, error: 'Forbidden: khusus akun warga' }
	}

	return { success: true, data: { userId: session.user.id } }
}

// ==========================================
// PEMBUATAN PENGADUAN
// ==========================================

export async function createComplaint(
	input: TCreateComplaint
): Promise<ActionResult<{ nomorTiket: string }>> {
	const authCheck = await requirePelapor()
	if (!authCheck.success) return authCheck

	const parsed = createComplaintSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Data pengaduan tidak valid'
		}
	}

	const { categoryId, incidentDate, ...data } = parsed.data
	const { userId } = authCheck.data

	try {
		const [category, district, subDistrict] = await Promise.all([
			db.complaintCategory.findUnique({ where: { id: categoryId } }),
			db.district.findUnique({ where: { id: data.districtId } }),
			db.subDistrict.findUnique({ where: { id: data.subDistrictId } })
		])
		if (!category) return { success: false, error: 'Kategori tidak ditemukan' }
		if (!district) return { success: false, error: 'Kecamatan tidak ditemukan' }
		if (!subDistrict) {
			return { success: false, error: 'Desa/kelurahan tidak ditemukan' }
		}

		const [year, month] = getTodayWibDate().split('-')
		const prefix = `PGD-${year.slice(2)}${month}-`

		return await db.$transaction(async (tx) => {
			// Kunci per bulan agar dua laporan bersamaan tidak mendapat nomor sama
			await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${prefix}))`

			const last = await tx.complaint.findFirst({
				where: { id: { startsWith: prefix } },
				orderBy: { id: 'desc' },
				select: { id: true }
			})
			const nomor = last ? Number(last.id.slice(prefix.length)) + 1 : 1
			if (nomor > 9999) {
				return {
					success: false,
					error: 'Nomor tiket bulan ini sudah habis'
				}
			}
			const nomorTiket = `${prefix}${String(nomor).padStart(4, '0')}`

			await tx.complaint.create({
				data: {
					...data,
					id: nomorTiket,
					category: category.name,
					incidentDate: new Date(`${incidentDate}T00:00:00+07:00`),
					reporterId: userId,
					condition: {
						// Prioritas awal SEDANG, ditetapkan ulang petugas saat disposisi
						create: { status: Status.MENUNGGU, priority: Priority.SEDANG }
					},
					histories: {
						create: {
							actorId: userId,
							activityType: ActivityType.DITERIMA,
							note: `Laporan diterima sistem dengan nomor tiket ${nomorTiket}.`
						}
					}
				}
			})

			return { success: true, data: { nomorTiket } }
		})
	} catch {
		return { success: false, error: 'Gagal menyimpan pengaduan' }
	}
}

// ==========================================
// TRANSPARANSI PUBLIK
// ==========================================

export async function trackComplaint(
	nomorTiket: string
): Promise<ActionResult<LacakPengaduan>> {
	try {
		const row = await db.complaint.findUnique({
			where: { id: String(nomorTiket).trim().toUpperCase() },
			include: complaintInclude
		})
		if (!row) return { success: false, error: 'Tiket tidak ditemukan' }

		return {
			success: true,
			data: {
				...toPengaduanPublik(row, new Date()),
				timeline: row.histories.map((h) => ({
					status: LINIMASA_LABEL[h.activityType],
					waktu: formatWaktu(h.createdAt)
				}))
			}
		}
	} catch {
		return { success: false, error: 'Gagal melacak pengaduan' }
	}
}

export async function getPublicFeed(
	input: TPublicFeedInput = {}
): Promise<ActionResult<PengaduanPublik[]>> {
	const parsed = publicFeedSchema.safeParse(input)
	if (!parsed.success) {
		return { success: false, error: 'Filter laporan publik tidak valid' }
	}

	const { search, status, kecamatan } = parsed.data
	const statusFilter =
		status === 'Diproses'
			? [Status.DIPROSES]
			: status === 'Selesai'
				? [Status.SELESAI]
				: STATUS_PUBLIK

	try {
		const rows = await db.complaint.findMany({
			where: {
				condition: { is: { status: { in: statusFilter } } },
				...(kecamatan ? { district: { name: kecamatan } } : {}),
				...(search
					? {
							OR: [
								{ id: { contains: search, mode: 'insensitive' } },
								{ title: { contains: search, mode: 'insensitive' } },
								{ category: { contains: search, mode: 'insensitive' } },
								{
									district: {
										name: { contains: search, mode: 'insensitive' }
									}
								}
							]
						}
					: {})
			},
			orderBy: { createdAt: 'desc' },
			take: 3,
			include: complaintInclude
		})
		const now = new Date()
		return {
			success: true,
			data: rows.map((row) => toPengaduanPublik(row, now))
		}
	} catch {
		return { success: false, error: 'Gagal memuat laporan publik' }
	}
}

export async function getPublicMap(): Promise<ActionResult<PetaKecamatan[]>> {
	try {
		const rows = await db.complaint.findMany({
			where: { condition: { is: { status: { in: STATUS_PUBLIK } } } },
			select: {
				district: { select: { name: true } },
				condition: { select: { status: true } }
			}
		})

		const peta = new Map<string, PetaKecamatan>()
		for (const row of rows) {
			const kecamatan = row.district.name
			const item = peta.get(kecamatan) ?? { kecamatan, diproses: 0, selesai: 0 }
			if (row.condition?.status === Status.SELESAI) item.selesai += 1
			else item.diproses += 1
			peta.set(kecamatan, item)
		}
		return { success: true, data: [...peta.values()] }
	} catch {
		return { success: false, error: 'Gagal memuat peta wilayah' }
	}
}

export async function getPublicStats(): Promise<ActionResult<StatistikPublik>> {
	try {
		const [rows, totalKecamatan] = await Promise.all([
			db.complaint.findMany({
				include: { district: true, department: true, condition: true }
			}),
			db.district.count()
		])

		const now = new Date()
		const records = rows.map(toSlaRecord)
		const kepatuhan = records
			.map((r) => isComplaintCompliant(r, now))
			.filter((hasil) => hasil !== null)
		const respons = records.flatMap((r) =>
			r.condition?.lastResponseAt
				? [diffDays(getComplaintStartDate(r), r.condition.lastResponseAt)]
				: []
		)

		return {
			success: true,
			data: {
				totalDitangani: records.filter(
					(r) => r.condition && STATUS_PUBLIK.includes(r.condition.status)
				).length,
				totalKecamatan,
				kecamatanAktif: new Set(rows.map((row) => row.districtId)).size,
				persenSesuaiSla: kepatuhan.length
					? Math.round(
							(kepatuhan.filter(Boolean).length / kepatuhan.length) * 100
						)
					: null,
				rataRataResponsHari: respons.length
					? roundTo(respons.reduce((a, b) => a + b, 0) / respons.length)
					: null
			}
		}
	} catch {
		return { success: false, error: 'Gagal memuat statistik publik' }
	}
}

// ==========================================
// PENGADUAN WARGA
// ==========================================

export async function getMyComplaints(): Promise<ActionResult<Pengaduan[]>> {
	const authCheck = await requirePelapor()
	if (!authCheck.success) return authCheck

	try {
		const rows = await db.complaint.findMany({
			where: { reporterId: authCheck.data.userId },
			orderBy: { createdAt: 'desc' },
			include: complaintInclude
		})
		const now = new Date()
		return { success: true, data: rows.map((row) => toPengaduan(row, now)) }
	} catch {
		return { success: false, error: 'Gagal memuat daftar pengaduan' }
	}
}

export async function getMyComplaintDetail(
	id: string
): Promise<ActionResult<DetailPengaduan>> {
	const authCheck = await requirePelapor()
	if (!authCheck.success) return authCheck

	try {
		const row = await db.complaint.findFirst({
			where: { id: String(id).trim(), reporterId: authCheck.data.userId },
			include: complaintInclude
		})
		if (!row) return { success: false, error: 'Pengaduan tidak ditemukan' }

		const now = new Date()
		const tanggapan = row.histories.findLast(
			(h) => h.activityType !== ActivityType.DITERIMA
		)

		return {
			success: true,
			data: {
				...toPengaduan(row, now),
				uraian: row.description,
				desa: row.subDistrict.name,
				koordinat: row.coordinates,
				tanggalLapor: formatWaktu(row.createdAt),
				tanggalKejadian: formatTanggal(row.incidentDate),
				foto: row.attachmentUrls,
				sla: {
					batasHari: getSlaRuleForCategory(row.category).selesaiHari,
					terpakai: Math.floor(
						diffDays(
							getComplaintStartDate(toSlaRecord(row)),
							row.condition?.finishedAt ?? now
						)
					)
				},
				timeline: row.histories.map((h) => ({
					status: LINIMASA_LABEL[h.activityType],
					waktu: formatWaktu(h.createdAt),
					catatan: h.note
				})),
				tanggapan: tanggapan
					? {
							petugas: row.department?.name ?? 'Petugas Verifikasi',
							waktu: formatWaktu(tanggapan.createdAt),
							isi: tanggapan.note
						}
					: null
			}
		}
	} catch {
		return { success: false, error: 'Gagal memuat detail pengaduan' }
	}
}

export async function getMyComplaintSummary(): Promise<
	ActionResult<RingkasanPengaduan>
> {
	const authCheck = await requirePelapor()
	if (!authCheck.success) return authCheck

	try {
		const rows = await db.complaint.findMany({
			where: { reporterId: authCheck.data.userId },
			include: { district: true, department: true, condition: true }
		})
		const now = new Date()
		const jumlah = (...status: Status[]) =>
			rows.filter((row) =>
				status.includes(row.condition?.status ?? Status.MENUNGGU)
			).length

		return {
			success: true,
			data: {
				totalLaporan: rows.length,
				sedangDiproses: jumlah(Status.MENUNGGU, Status.DIPROSES),
				selesaiSesuaiSla: rows.filter(
					(row) =>
						row.condition?.status === Status.SELESAI &&
						isComplaintCompliant(toSlaRecord(row), now)
				).length,
				ditolak: jumlah(Status.DITOLAK)
			}
		}
	} catch {
		return { success: false, error: 'Gagal memuat ringkasan pengaduan' }
	}
}
