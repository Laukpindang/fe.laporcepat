import type { ReactNode } from 'react'
import { AuthRouteGuard } from '@/components/auth-route-guard'
import { requireRouteRole } from '@/lib/route-guard'

export default async function PengaduanLayout({
	children
}: {
	children: ReactNode
}) {
	await requireRouteRole(['PELAPOR'])

	return <AuthRouteGuard allowedRoles={['PELAPOR']}>{children}</AuthRouteGuard>
}
