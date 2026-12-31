import z from 'zod'

const PHONE_REGEX = /^(\+62|62|0)8[1-9][0-9]{6,11}$/

export function createUpdateProfileSchema(requireReporterContact: boolean) {
	return z
		.object({
			name: z
				.string()
				.trim()
				.min(3, 'Nama lengkap harus terdiri dari minimal 3 karakter.'),
			phoneNumber: z.string().trim().optional().default(''),
			districtId: z.string().trim().optional().default(''),
			newPassword: z.string().optional().default(''),
			confirmPassword: z.string().optional().default('')
		})
		.superRefine((data, ctx) => {
			if (requireReporterContact) {
				if (!PHONE_REGEX.test(data.phoneNumber)) {
					ctx.addIssue({
						code: 'custom',
						path: ['phoneNumber'],
						message: 'Format nomor ponsel tidak valid (contoh: 081234567890).'
					})
				}

				if (!data.districtId) {
					ctx.addIssue({
						code: 'custom',
						path: ['districtId'],
						message: 'Kecamatan domisili wajib dipilih.'
					})
				}
			}

			if (!data.newPassword && !data.confirmPassword) return

			if (data.newPassword.length < 8) {
				ctx.addIssue({
					code: 'custom',
					path: ['newPassword'],
					message: 'Kata sandi baru minimal 8 karakter.'
				})
			}

			if (data.newPassword !== data.confirmPassword) {
				ctx.addIssue({
					code: 'custom',
					path: ['confirmPassword'],
					message: 'Konfirmasi kata sandi tidak cocok.'
				})
			}
		})
}

export const updateProfileSchema = createUpdateProfileSchema(true)

export type TUpdateProfile = z.input<typeof updateProfileSchema>
