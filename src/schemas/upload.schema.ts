import z from 'zod'

export const ALLOWED_MIME_TO_EXT: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
}

export const MAX_FILES = 4
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

export const fileMetaSchema = z.object({
	name: z.string().min(1),
	type: z
		.string()
		.refine((mime) => Object.keys(ALLOWED_MIME_TO_EXT).includes(mime), {
			message: 'Format foto harus JPG, PNG, atau WEBP'
		}),
	size: z
		.number()
		.positive('File tidak boleh kosong')
		.max(MAX_FILE_SIZE_BYTES, 'Ukuran tiap file maksimal 5 MB')
})

export type TFileMeta = z.infer<typeof fileMetaSchema>
