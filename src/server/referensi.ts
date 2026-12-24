'use server'

import { db } from '@/lib/prisma'
import type { ActionResult } from '@/schemas/sla.schema'

const GAGAL_MEMUAT = {
	success: false,
	error: 'Gagal memuat data referensi'
} as const

export async function getKecamatanList(): Promise<
	ActionResult<Array<{ id: string; nama: string }>>
> {
	try {
		const rows = await db.district.findMany({ orderBy: { name: 'asc' } })
		return {
			success: true,
			data: rows.map((row) => ({ id: row.id, nama: row.name }))
		}
	} catch {
		return GAGAL_MEMUAT
	}
}

export async function getKelurahanList(): Promise<
	ActionResult<Array<{ id: string; nama: string }>>
> {
	try {
		const rows = await db.subDistrict.findMany({ orderBy: { name: 'asc' } })
		return {
			success: true,
			data: rows.map((row) => ({ id: row.id, nama: row.name }))
		}
	} catch {
		return GAGAL_MEMUAT
	}
}

export async function getOpdAktifList(): Promise<
	ActionResult<Array<{ id: string; kode: string; nama: string }>>
> {
	try {
		const rows = await db.department.findMany({
			where: { isActive: true },
			orderBy: { name: 'asc' }
		})
		return {
			success: true,
			data: rows.map((row) => ({ id: row.id, kode: row.code, nama: row.name }))
		}
	} catch {
		return GAGAL_MEMUAT
	}
}

export async function getKategoriList(): Promise<
	ActionResult<
		Array<{
			id: string
			nama: string
			deskripsi: string | null
			slaResponsHari: number
			slaSelesaiHari: number
		}>
	>
> {
	try {
		const rows = await db.complaintCategory.findMany({
			orderBy: { name: 'asc' }
		})
		return {
			success: true,
			data: rows.map((row) => ({
				id: row.id,
				nama: row.name,
				deskripsi: row.description,
				slaResponsHari: row.responseDays,
				slaSelesaiHari: row.resolutionDays
			}))
		}
	} catch {
		return GAGAL_MEMUAT
	}
}
