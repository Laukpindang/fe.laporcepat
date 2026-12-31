'use server'

import { hashPassword } from 'better-auth/crypto'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'
import {
	createUpdateProfileSchema,
	type TUpdateProfile
} from '@/schemas/profile.schema'
import type { ActionResult } from '@/schemas/sla.schema'
import { getMyComplaintSummary } from '@/server/pengaduan'

export interface DistrictOption {
	id: string
	name: string
}

export interface MyProfileData {
	userId: string
	name: string
	email: string
	nik: string | null
	phoneNumber: string
	districtId: string
	districtName: string
	hasReporterProfile: boolean
	totalLaporan: number
	selesaiSla: number
	lastLoginWib: string | null
}

function formatLastLoginWib(date: Date | null | undefined): string | null {
	if (!date) return null

	const formatted = date.toLocaleString('id-ID', {
		day: '2-digit',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		timeZone: 'Asia/Jakarta'
	})

	return `${formatted.replace('.', ':')} WIB`
}

async function getAuthenticatedPelapor() {
	const session = await auth.api.getSession({
		headers: await headers()
	})

	if (!session?.user) {
		return {
			success: false as const,
			error: 'Unauthorized: silakan login terlebih dahulu'
		}
	}

	const user = await db.user.findUnique({
		where: { id: session.user.id },
		select: {
			id: true,
			name: true,
			email: true,
			role: true,
			isActive: true,
			reporterProfile: {
				select: {
					nik: true,
					phoneNumber: true,
					districtId: true,
					district: {
						select: {
							id: true,
							name: true
						}
					}
				}
			}
		}
	})

	if (!user || !user.isActive) {
		return {
			success: false as const,
			error: 'Akun Anda tidak aktif. Silakan masuk kembali.'
		}
	}

	if (user.role !== 'PELAPOR') {
		return {
			success: false as const,
			error: 'Forbidden: akses khusus akun warga'
		}
	}

	return { success: true as const, user }
}

export async function getMyProfile(): Promise<
	ActionResult<{ profile: MyProfileData; districts: DistrictOption[] }>
> {
	const authCheck = await getAuthenticatedPelapor()
	if (!authCheck.success) return authCheck

	const { user } = authCheck

	try {
		const [latestSession, summaryRes, districts] = await Promise.all([
			db.session.findFirst({
				where: { userId: user.id },
				orderBy: { createdAt: 'desc' },
				select: { createdAt: true }
			}),
			getMyComplaintSummary(),
			db.district.findMany({
				orderBy: { name: 'asc' },
				select: { id: true, name: true }
			})
		])

		const totalLaporan = summaryRes.success ? summaryRes.data.totalLaporan : 0
		const selesaiSla = summaryRes.success ? summaryRes.data.selesaiSesuaiSla : 0

		return {
			success: true,
			data: {
				profile: {
					userId: user.id,
					name: user.name,
					email: user.email,
					nik: user.reporterProfile?.nik ?? null,
					phoneNumber: user.reporterProfile?.phoneNumber ?? '',
					districtId: user.reporterProfile?.districtId ?? '',
					districtName: user.reporterProfile?.district.name ?? 'Belum diatur',
					hasReporterProfile: Boolean(user.reporterProfile),
					totalLaporan,
					selesaiSla,
					lastLoginWib: formatLastLoginWib(latestSession?.createdAt)
				},
				districts
			}
		}
	} catch {
		return { success: false, error: 'Gagal memuat data profil akun.' }
	}
}

export async function updateMyProfile(
	input: TUpdateProfile
): Promise<ActionResult<MyProfileData>> {
	const authCheck = await getAuthenticatedPelapor()
	if (!authCheck.success) return authCheck

	const { user } = authCheck
	const hasReporterProfile = Boolean(user.reporterProfile)
	const parsed = createUpdateProfileSchema(hasReporterProfile).safeParse(input)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.'
		}
	}

	const { name, phoneNumber, districtId, newPassword } = parsed.data

	let district: { id: string; name: string } | null = null
	if (hasReporterProfile) {
		district = await db.district.findUnique({
			where: { id: districtId },
			select: { id: true, name: true }
		})
		if (!district) {
			return { success: false, error: 'Kecamatan domisili tidak ditemukan.' }
		}
	}

	try {
		const hashedPassword = newPassword ? await hashPassword(newPassword) : null

		await db.$transaction(async (tx) => {
			await tx.user.update({
				where: { id: user.id },
				data: { name }
			})

			if (hasReporterProfile && district) {
				await tx.reporterProfile.update({
					where: { userId: user.id },
					data: {
						phoneNumber,
						districtId: district.id
					}
				})
			}

			if (hashedPassword) {
				const credentialAccount = await tx.account.findFirst({
					where: {
						userId: user.id,
						providerId: 'credential'
					},
					select: { id: true }
				})

				if (credentialAccount) {
					await tx.account.update({
						where: { id: credentialAccount.id },
						data: { password: hashedPassword }
					})
				} else {
					await tx.account.create({
						data: {
							accountId: user.id,
							providerId: 'credential',
							userId: user.id,
							password: hashedPassword
						}
					})
				}
			}
		})

		revalidatePath('/profil')

		const refreshed = await getMyProfile()
		if (!refreshed.success) {
			return {
				success: true,
				data: {
					userId: user.id,
					name,
					email: user.email,
					nik: user.reporterProfile?.nik ?? null,
					phoneNumber: hasReporterProfile ? phoneNumber : '',
					districtId: hasReporterProfile && district ? district.id : '',
					districtName:
						hasReporterProfile && district ? district.name : 'Belum diatur',
					hasReporterProfile,
					totalLaporan: 0,
					selesaiSla: 0,
					lastLoginWib: null
				}
			}
		}

		return {
			success: true,
			data: refreshed.data.profile
		}
	} catch {
		return {
			success: false,
			error: 'Gagal menyimpan perubahan data akun. Silakan coba lagi.'
		}
	}
}
