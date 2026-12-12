'use server'

import { headers } from 'next/headers'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { supabaseAdmin } from '@/lib/supabase-admin'

import {
	ALLOWED_MIME_TO_EXT,
	fileMetaSchema,
	MAX_FILES
} from '@/schemas/upload.schema'

const requestSignedUrlsSchema = z
	.array(fileMetaSchema)
	.min(1, 'Pilih minimal 1 gambar')
	.max(MAX_FILES, `Maksimal ${MAX_FILES} gambar sekaligus`)

export interface SignedUploadItem {
	originalName: string
	path: string
	signedUrl: string
	token: string
	publicUrl: string
}

export async function createComplaintSignedUploadUrls(
	filesMeta: Array<{ name: string; type: string; size: number }>
): Promise<
	| { success: true; data: SignedUploadItem[] }
	| { success: false; error: string }
> {
	const session = await auth.api.getSession({
		headers: await headers()
	})

	if (!session?.user) {
		return { success: false, error: 'Unauthorized' }
	}

	const parsed = requestSignedUrlsSchema.safeParse(filesMeta)
	if (!parsed.success) {
		return {
			success: false,
			error: parsed.error.issues[0]?.message ?? 'Metadata file tidak valid'
		}
	}

	const bucket = process.env.NEXT_PUBLIC_STORAGE_BUCKET || 'storage-laporcepat'
	const now = new Date()
	const year = now.getUTCFullYear()
	const month = String(now.getUTCMonth() + 1).padStart(2, '0')

	const results: SignedUploadItem[] = []

	for (const meta of parsed.data) {
		const ext = ALLOWED_MIME_TO_EXT[meta.type]
		const filePath = `complaints/${year}/${month}/${meta.name}.${ext}`

		const { data, error } = await supabaseAdmin.storage
			.from(bucket)
			.createSignedUploadUrl(filePath)

		if (error || !data) {
			return {
				success: false,
				error: `Gagal membuat signed upload URL: ${error?.message ?? 'Unknown error'}`
			}
		}

		const { data: publicUrlData } = supabaseAdmin.storage
			.from(bucket)
			.getPublicUrl(filePath)

		results.push({
			originalName: meta.name,
			path: data.path,
			signedUrl: data.signedUrl,
			token: data.token,
			publicUrl: publicUrlData.publicUrl
		})
	}

	return { success: true, data: results }
}
