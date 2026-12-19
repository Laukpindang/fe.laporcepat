'use server'

import { db } from '@/lib/prisma'
import type { ActionResult } from '@/schemas/sla.schema'

export interface KecamatanOption {
	id: string
	nama: string
}

export interface KelurahanOption {
	id: string
	nama: string
	kecamatanId: string
}

export interface OpdOption {
	id: string
	kode: string
	nama: string
}

export interface KategoriOption {
	id: string
	nama: string
	deskripsi: string | null
	ikon: string | null
	slaResponsHari: number
	slaSelesaiHari: number
	defaultOpdId: string | null
	defaultOpd: string | null
}

function failure(err: unknown, fallback: string) {
	return {
		success: false as const,
		error: err instanceof Error ? err.message : fallback
	}
}

export async function getKecamatanList(): Promise<
	ActionResult<KecamatanOption[]>
> {
	try {
		const rows = await db.district.findMany({
			orderBy: { name: 'asc' },
			select: { id: true, name: true }
		})
		return {
			success: true,
			data: rows.map((row) => ({ id: row.id, nama: row.name }))
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat data kecamatan')
	}
}

export async function getKelurahanByKecamatan(
	kecamatanId: string
): Promise<ActionResult<KelurahanOption[]>> {
	const id = typeof kecamatanId === 'string' ? kecamatanId.trim() : ''
	if (!id) {
		return { success: false, error: 'ID kecamatan wajib diisi' }
	}

	try {
		const rows = await db.subDistrict.findMany({
			where: { districtId: id },
			orderBy: { name: 'asc' },
			select: { id: true, name: true, districtId: true }
		})
		return {
			success: true,
			data: rows.map((row) => ({
				id: row.id,
				nama: row.name,
				kecamatanId: row.districtId ?? id
			}))
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat data kelurahan')
	}
}

export async function getActiveOpdList(): Promise<ActionResult<OpdOption[]>> {
	try {
		const rows = await db.department.findMany({
			where: { isActive: true },
			orderBy: { name: 'asc' },
			select: { id: true, code: true, name: true }
		})
		return {
			success: true,
			data: rows.map((row) => ({ id: row.id, kode: row.code, nama: row.name }))
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat data OPD')
	}
}

export async function getKategoriList(): Promise<
	ActionResult<KategoriOption[]>
> {
	try {
		const rows = await db.complaintCategory.findMany({
			where: { isActive: true },
			orderBy: { name: 'asc' },
			select: {
				id: true,
				name: true,
				description: true,
				icon: true,
				slaResponseDays: true,
				slaResolutionDays: true,
				defaultDepartmentId: true,
				defaultDepartment: { select: { name: true, isActive: true } }
			}
		})
		return {
			success: true,
			data: rows.map((row) => ({
				id: row.id,
				nama: row.name,
				deskripsi: row.description,
				ikon: row.icon,
				slaResponsHari: row.slaResponseDays,
				slaSelesaiHari: row.slaResolutionDays,
				defaultOpdId: row.defaultDepartment?.isActive
					? row.defaultDepartmentId
					: null,
				defaultOpd: row.defaultDepartment?.isActive
					? row.defaultDepartment.name
					: null
			}))
		}
	} catch (err: unknown) {
		return failure(err, 'Gagal memuat data kategori pengaduan')
	}
}
