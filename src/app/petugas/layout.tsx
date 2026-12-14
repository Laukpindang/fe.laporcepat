import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { requirePetugasSession } from '@/server/verifikasi'

export default async function PetugasLayout({
	children
}: {
	children: ReactNode
}) {
	const authCheck = await requirePetugasSession()

	if (!authCheck.success) {
		if (authCheck.error.startsWith('Unauthorized')) {
			redirect('/login')
		}
		redirect('/')
	}

	return <>{children}</>
}
