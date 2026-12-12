import z from 'zod'

export const registerReporterSchema = z
	.object({
		name: z.string().trim().min(2, 'Nama minimal 2 karakter'),
		email: z.email('Format email tidak valid').trim(),
		password: z.string().min(8, 'Password minimal 8 karakter'),
		nik: z
			.string()
			.trim()
			.length(16, 'NIK harus 16 digit')
			.regex(/^\d+$/, 'NIK hanya boleh berisi angka'),
		phoneNumber: z
			.string()
			.trim()
			.regex(
				/^(\+62|62|0)8[1-9][0-9]{6,11}$/,
				'Format nomor ponsel tidak valid'
			),
		districtId: z.string().trim().min(1, 'Kecamatan wajib dipilih'),
		confirmPassword: z.string(),
		agreeTerms: z.boolean().refine((val) => val === true, {
			error: 'Anda wajib menyetujui Syarat Layanan & Kebijakan Privasi'
		})
	})
	.refine((data) => data.password === data.confirmPassword, {
		error: 'Password tidak cocok',
		path: ['confirmPassword']
	})
export type TRegisterReporter = z.infer<typeof registerReporterSchema>

export const registerStaffSchema = z.object({
	name: z.string().trim().min(2, 'Nama minimal 2 karakter'),
	email: z.email('Format email tidak valid').trim(),
	password: z.string().min(8, 'Password minimal 8 karakter'),
	role: z.enum(['ADMIN', 'OPD'])
})
export type TRegisterStaff = z.infer<typeof registerStaffSchema>

export const loginSchema = z.object({
	email: z.email('Format email tidak valid').trim(),
	password: z.string().min(1, 'Password wajib diisi')
})
export type TLogin = z.infer<typeof loginSchema>
