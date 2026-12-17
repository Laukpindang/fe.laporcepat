'use server'

import { headers } from 'next/headers'
import type { Role } from '@/generated/prisma/enums'

import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'

import {
	loginSchema,
	registerReporterSchema,
	registerStaffSchema,
	type TLogin,
	type TRegisterReporter,
	type TRegisterStaff
} from '@/schemas/auth.schema'

type AuthOutput =
	| {
			success: true
			data: { id: string; name: string; email: string; role: Role }
	  }
	| { success: false; error: string }

export async function registerReporter(
	input: TRegisterReporter
): Promise<AuthOutput> {
	const parsed = registerReporterSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Data registrasi tidak valid'
		}
	}

	const { name, email, password, nik, phoneNumber, districtId } = parsed.data
	const normalizedEmail = email.toLowerCase()

	const existingNik = await db.reporterProfile.findUnique({
		where: { nik },
		select: { id: true }
	})
	if (existingNik) {
		return { success: false, error: 'NIK sudah terdaftar' }
	}

	const district = await db.district.findUnique({
		where: { id: districtId },
		select: { id: true }
	})
	if (!district) {
		return { success: false, error: 'Kecamatan tidak ditemukan' }
	}

	let createdUserId: string | null = null

	try {
		const signUpResult = await auth.api.signUpEmail({
			body: {
				name,
				email: normalizedEmail,
				password
			},
			headers: await headers()
		})

		createdUserId = signUpResult.user.id

		await db.$transaction(async (tx) => {
			await tx.user.update({
				where: { id: signUpResult.user.id },
				data: { role: 'PELAPOR' }
			})

			await tx.reporterProfile.create({
				data: {
					userId: signUpResult.user.id,
					nik,
					phoneNumber,
					districtId
				}
			})
		})

		return {
			success: true,
			data: {
				id: signUpResult.user.id,
				name: signUpResult.user.name,
				email: signUpResult.user.email,
				role: 'PELAPOR' as const
			}
		}
	} catch (err: unknown) {
		if (createdUserId) {
			await db.user.delete({ where: { id: createdUserId } }).catch(() => {})
		}

		const message =
			err instanceof Error ? err.message : 'Gagal mendaftarkan akun pelapor'
		return { success: false, error: message }
	}
}

export async function registerStaff(
	input: TRegisterStaff
): Promise<AuthOutput> {
	const session = await auth.api.getSession({
		headers: await headers()
	})

	if (!session?.user) {
		return {
			success: false,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}

	const currentUserRole = (session.user as { role?: string }).role
	if (currentUserRole !== 'ADMIN') {
		return {
			success: false,
			error:
				'Forbidden: hanya ADMIN yang dapat mendaftarkan akun ADMIN atau OPD'
		}
	}

	const parsed = registerStaffSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Data akun tidak valid'
		}
	}

	const { name, email, password, role } = parsed.data
	const normalizedEmail = email.toLowerCase()

	let createdUserId: string | null = null

	try {
		const created = await auth.api.signUpEmail({
			body: {
				name,
				email: normalizedEmail,
				password
			},
			headers: await headers()
		})

		createdUserId = created.user.id

		const updatedUser = await db.user.update({
			where: { id: created.user.id },
			data: { role },
			select: {
				id: true,
				name: true,
				email: true,
				role: true
			}
		})

		return {
			success: true,
			data: updatedUser
		}
	} catch (err: unknown) {
		if (createdUserId) {
			await db.user.delete({ where: { id: createdUserId } }).catch(() => {})
		}

		const message =
			err instanceof Error ? err.message : 'Gagal mendaftarkan akun petugas'
		return { success: false, error: message }
	}
}

export async function login(input: TLogin): Promise<AuthOutput> {
	const parsed = loginSchema.safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error:
				parsed.error.issues[0]?.message ?? 'Email atau password tidak valid'
		}
	}

	try {
		const res = await auth.api.signInEmail({
			body: {
				email: parsed.data.email.toLowerCase(),
				password: parsed.data.password
			},
			headers: await headers()
		})

		const dbUser = await db.user.findUnique({
			where: { id: res.user.id },
			select: {
				id: true,
				name: true,
				email: true,
				role: true,
				isActive: true
			}
		})

		if (!dbUser?.isActive) {
			await auth.api.signOut({
				headers: await headers()
			})
			return {
				success: false,
				error: 'Akun Anda dinonaktifkan. Hubungi administrator sistem.'
			}
		}

		return {
			success: true,
			data: {
				id: res.user.id,
				name: res.user.name,
				email: res.user.email,
				role: dbUser?.role ?? 'PELAPOR'
			}
		}
	} catch (err: unknown) {
		const message =
			err instanceof Error ? err.message : 'Email atau password salah'
		return { success: false, error: message }
	}
}

export async function logout() {
	try {
		await auth.api.signOut({
			headers: await headers()
		})
		return { success: true }
	} catch (err: unknown) {
		const message =
			err instanceof Error ? err.message : 'Gagal melakukan logout'
		return { success: false, error: message }
	}
}
