'use server'

import { headers } from 'next/headers'
import { ActivityType, type Role, Status } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import { getSlaRuleForCategory } from '@/lib/sla'
import type {
	ComplaintLogsExportResult,
	ComplaintLogsResult,
	TComplaintLogExportInput,
	TComplaintLogQueryInput
} from '@/schemas/log.schema'
import type { ActionResult } from '@/schemas/sla.schema'
import {
	disposisiSchema,
	klarifikasiSchema,
	mapPriorityToDb,
	penolakanSchema,
	type TDisposisiInput,
	type TKlarifikasiInput,
	type TPenolakanInput
} from '@/schemas/verifikasi.schema'
import { getComplaintLogs, getComplaintLogsForExport } from '@/server/log'

export type { ActionResult }

const ALLOWED_PETUGAS_ROLES: ReadonlySet<Role> = new Set(['ADMIN', 'OPD'])

export async function requirePetugasSession(): Promise<
	ActionResult<{ userId: string; role: Role }>
> {
	const session = await auth.api.getSession({
		headers: await headers()
	})

	if (!session?.user) {
		return {
			success: false,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}

	const role = (session.user as { role?: Role }).role
	if (!role || !ALLOWED_PETUGAS_ROLES.has(role)) {
		return {
			success: false,
			error: 'Forbidden: akses khusus petugas (ADMIN/OPD)'
		}
	}

	return {
		success: true,
		data: {
			userId: session.user.id,
			role
		}
	}
}

function maskNik(nik: string | null | undefined): string | null {
	if (!nik) return null
	if (nik.length <= 8) return '****'
	return `${nik.slice(0, 6)}******${nik.slice(-4)}`
}

export async function getVerificationQueue(
	input: TComplaintLogQueryInput = {}
): Promise<ActionResult<ComplaintLogsResult>> {
	return getComplaintLogs(input)
}

export async function exportVerificationQueueCsv(
	input: TComplaintLogExportInput = {}
): Promise<ActionResult<ComplaintLogsExportResult>> {
	return getComplaintLogsForExport(input)
}

export async function getActiveDepartments(): Promise<
	ActionResult<Array<{ id: string; code: string; name: string }>>
> {
	const authCheck = await requirePetugasSession()
	if (!authCheck.success) return authCheck

	const departments = await db.department.findMany({
		where: { isActive: true },
		orderBy: { name: 'asc' },
		select: { id: true, code: true, name: true }
	})

	return { success: true, data: departments }
}

export interface VerificationDetailData {
	id: string
	kategori: string
	judul: string
	deskripsi: string
	alamat: string
	koordinat: string | null
	tanggalKejadian: string
	tanggalMasuk: string
	lampiran: string[]
	kecamatan: string
	desa: string
	opdId: string | null
	opd: string | null
	status: 'MENUNGGU' | 'DIPROSES' | 'SELESAI' | 'DITOLAK'
	prioritas: 'RENDAH' | 'SEDANG' | 'TINGGI' | 'DARURAT'
	terakhirRespon: string | null
	selesaiPada: string | null
	sla: {
		responsHari: number
		selesaiHari: number
	}
	penolakan: {
		alasan: string
		deskripsi: string
		verifikator: string
		waktu: string
	} | null
	riwayat: Array<{
		id: string
		jenisAktivitas: string
		catatan: string
		waktu: string
		aktor: string
		aktorRole: string
	}>
}

export async function getVerificationDetail(
	complaintId: string
): Promise<ActionResult<VerificationDetailData>> {
	const authCheck = await requirePetugasSession()
	if (!authCheck.success) return authCheck

	const trimmedId = complaintId.trim()
	if (!trimmedId) {
		return { success: false, error: 'ID pengaduan wajib diisi' }
	}

	const complaint = await db.complaint.findUnique({
		where: { id: trimmedId },
		select: {
			id: true,
			category: true,
			title: true,
			description: true,
			address: true,
			coordinates: true,
			incidentDate: true,
			attachmentUrls: true,
			createdAt: true,
			updatedAt: true,
			district: { select: { id: true, name: true } },
			subDistrict: { select: { id: true, name: true } },
			department: { select: { id: true, code: true, name: true } },
			condition: {
				select: {
					status: true,
					priority: true,
					lastResponseAt: true,
					finishedAt: true
				}
			},
			rejection: {
				select: {
					reason: true,
					description: true,
					isActive: true,
					createdAt: true,
					verifier: { select: { id: true, name: true } }
				}
			},
			histories: {
				orderBy: { createdAt: 'asc' },
				select: {
					id: true,
					activityType: true,
					note: true,
					createdAt: true,
					actor: { select: { id: true, name: true, role: true } }
				}
			}
		}
	})

	if (!complaint) {
		return {
			success: false,
			error: 'Pengaduan tidak ditemukan'
		}
	}

	const slaRule = getSlaRuleForCategory(complaint.category)

	return {
		success: true,
		data: {
			id: complaint.id,
			kategori: complaint.category,
			judul: complaint.title,
			deskripsi: complaint.description,
			alamat: complaint.address,
			koordinat: complaint.coordinates,
			tanggalKejadian: complaint.incidentDate.toISOString(),
			tanggalMasuk: complaint.createdAt.toISOString(),
			lampiran: complaint.attachmentUrls,
			kecamatan: complaint.district.name,
			desa: complaint.subDistrict.name,
			opdId: complaint.department?.id ?? null,
			opd: complaint.department?.name ?? null,
			status: complaint.condition?.status ?? Status.MENUNGGU,
			prioritas: complaint.condition?.priority ?? 'SEDANG',
			terakhirRespon: complaint.condition?.lastResponseAt?.toISOString() ?? null,
			selesaiPada: complaint.condition?.finishedAt?.toISOString() ?? null,
			sla: slaRule,
			penolakan: complaint.rejection?.isActive
				? {
						alasan: complaint.rejection.reason,
						deskripsi: complaint.rejection.description,
						verifikator: complaint.rejection.verifier.name,
						waktu: complaint.rejection.createdAt.toISOString()
					}
				: null,
			riwayat: complaint.histories.map((h) => ({
				id: h.id,
				jenisAktivitas: h.activityType,
				catatan: h.note,
				waktu: h.createdAt.toISOString(),
				aktor: h.actor.name,
				aktorRole: h.actor.role
			}))
		}
	}
}

export interface ReporterContactData {
	pelaporId: string
	nama: string
	email: string
	nomorPonsel: string | null
	nikMasked: string | null
	kecamatan: string | null
}

export async function getReporterContact(
	complaintId: string
): Promise<ActionResult<ReporterContactData>> {
	const authCheck = await requirePetugasSession()
	if (!authCheck.success) return authCheck

	const trimmedId = complaintId.trim()
	if (!trimmedId) {
		return { success: false, error: 'ID pengaduan wajib diisi' }
	}

	const complaint = await db.complaint.findUnique({
		where: { id: trimmedId },
		select: {
			reporter: {
				select: {
					id: true,
					name: true,
					email: true,
					reporterProfile: {
						select: {
							nik: true,
							phoneNumber: true,
							district: { select: { name: true } }
						}
					}
				}
			}
		}
	})

	if (!complaint) {
		return {
			success: false,
			error: 'Pengaduan tidak ditemukan'
		}
	}

	return {
		success: true,
		data: {
			pelaporId: complaint.reporter.id,
			nama: complaint.reporter.name,
			email: complaint.reporter.email,
			nomorPonsel: complaint.reporter.reporterProfile?.phoneNumber ?? null,
			nikMasked: maskNik(complaint.reporter.reporterProfile?.nik),
			kecamatan: complaint.reporter.reporterProfile?.district.name ?? null
		}
	}
}

export async function dispatchComplaint(
	complaintId: string,
	input: TDisposisiInput
): Promise<
	ActionResult<{
		complaintId: string
		departmentId: string
		departmentName: string
		status: Status
		priority: ReturnType<typeof mapPriorityToDb>
		lastResponseAt: string
	}>
> {
	const authCheck = await requirePetugasSession()
	if (!authCheck.success) return authCheck

	const parsed = disposisiSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Data disposisi tidak valid'
		}
	}

	const { departmentId, priority, note } = parsed.data
	const dbPriority = mapPriorityToDb(priority)

	const department = await db.department.findFirst({
		where: { id: departmentId, isActive: true },
		select: { id: true, name: true }
	})
	if (!department) {
		return {
			success: false,
			error: 'OPD tujuan tidak ditemukan atau tidak aktif'
		}
	}

	return db.$transaction(async (tx) => {
		const locked = await tx.$queryRaw<Array<{ id: string }>>`
			SELECT id FROM complaints WHERE id = ${complaintId} FOR UPDATE
		`
		if (locked.length === 0) {
			return {
				success: false,
				error: 'Pengaduan tidak ditemukan'
			}
		}

		const condition = await tx.complaintCondition.findUnique({
			where: { complaintId },
			select: { status: true }
		})

		if (
			condition?.status === Status.SELESAI ||
			condition?.status === Status.DITOLAK
		) {
			return {
				success: false,
				error:
					'Pengaduan yang sudah berstatus Selesai atau Ditolak tidak dapat didisposisikan lagi'
			}
		}

		const now = new Date()

		await tx.complaint.update({
			where: { id: complaintId },
			data: { departmentId: department.id }
		})

		await tx.complaintCondition.upsert({
			where: { complaintId },
			update: {
				status: Status.DIPROSES,
				priority: dbPriority,
				lastResponseAt: now
			},
			create: {
				complaintId,
				status: Status.DIPROSES,
				priority: dbPriority,
				lastResponseAt: now
			}
		})

		await tx.complaintHistory.create({
			data: {
				complaintId,
				actorId: authCheck.data.userId,
				activityType: ActivityType.DISPOSISI,
				note: `Disposisi ke ${department.name} (Prioritas: ${priority}). ${note}`
			}
		})

		return {
			success: true,
			data: {
				complaintId,
				departmentId: department.id,
				departmentName: department.name,
				status: Status.DIPROSES,
				priority: dbPriority,
				lastResponseAt: now.toISOString()
			}
		}
	})
}

export async function clarifyComplaint(
	complaintId: string,
	input: TKlarifikasiInput
): Promise<
	ActionResult<{
		complaintId: string
		historyId: string
		activityType: ActivityType
		lastResponseAt: string
	}>
> {
	const authCheck = await requirePetugasSession()
	if (!authCheck.success) return authCheck

	const parsed = klarifikasiSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Catatan klarifikasi tidak valid'
		}
	}

	const { note } = parsed.data

	return db.$transaction(async (tx) => {
		const locked = await tx.$queryRaw<Array<{ id: string }>>`
			SELECT id FROM complaints WHERE id = ${complaintId} FOR UPDATE
		`
		if (locked.length === 0) {
			return {
				success: false,
				error: 'Pengaduan tidak ditemukan'
			}
		}

		const condition = await tx.complaintCondition.findUnique({
			where: { complaintId },
			select: { status: true }
		})

		if (
			condition?.status === Status.SELESAI ||
			condition?.status === Status.DITOLAK
		) {
			return {
				success: false,
				error:
					'Tidak dapat meminta klarifikasi pada pengaduan yang sudah Selesai atau Ditolak'
			}
		}

		const now = new Date()

		await tx.complaintCondition.upsert({
			where: { complaintId },
			update: { lastResponseAt: now },
			create: {
				complaintId,
				status: Status.MENUNGGU,
				lastResponseAt: now
			}
		})

		const history = await tx.complaintHistory.create({
			data: {
				complaintId,
				actorId: authCheck.data.userId,
				activityType: ActivityType.KLARIFIKASI,
				note
			}
		})

		return {
			success: true,
			data: {
				complaintId,
				historyId: history.id,
				activityType: history.activityType,
				lastResponseAt: now.toISOString()
			}
		}
	})
}

export async function rejectComplaint(
	complaintId: string,
	input: TPenolakanInput
): Promise<
	ActionResult<{
		complaintId: string
		status: Status
		reason: string
		description: string
		lastResponseAt: string
	}>
> {
	const authCheck = await requirePetugasSession()
	if (!authCheck.success) return authCheck

	const parsed = penolakanSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Data penolakan tidak valid'
		}
	}

	const { reason, description } = parsed.data

	return db.$transaction(async (tx) => {
		const locked = await tx.$queryRaw<Array<{ id: string }>>`
			SELECT id FROM complaints WHERE id = ${complaintId} FOR UPDATE
		`
		if (locked.length === 0) {
			return {
				success: false,
				error: 'Pengaduan tidak ditemukan'
			}
		}

		const condition = await tx.complaintCondition.findUnique({
			where: { complaintId },
			select: { status: true }
		})

		if (
			condition?.status === Status.SELESAI ||
			condition?.status === Status.DITOLAK
		) {
			return {
				success: false,
				error:
					'Pengaduan yang sudah berstatus Selesai atau Ditolak tidak dapat ditolak ulang'
			}
		}

		const now = new Date()

		await tx.complaintRejection.upsert({
			where: { complaintId },
			update: {
				reason,
				description,
				isActive: true,
				verifierId: authCheck.data.userId,
				createdAt: now
			},
			create: {
				complaintId,
				reason,
				description,
				isActive: true,
				verifierId: authCheck.data.userId,
				createdAt: now
			}
		})

		await tx.complaintCondition.upsert({
			where: { complaintId },
			update: {
				status: Status.DITOLAK,
				lastResponseAt: now,
				finishedAt: now
			},
			create: {
				complaintId,
				status: Status.DITOLAK,
				lastResponseAt: now,
				finishedAt: now
			}
		})

		await tx.complaintHistory.create({
			data: {
				complaintId,
				actorId: authCheck.data.userId,
				activityType: ActivityType.PENOLAKAN,
				note: `${reason}: ${description}`
			}
		})

		return {
			success: true,
			data: {
				complaintId,
				status: Status.DITOLAK,
				reason,
				description,
				lastResponseAt: now.toISOString()
			}
		}
	})
}
