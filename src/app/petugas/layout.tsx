import type { ReactNode } from 'react'
import { AuthRouteGuard } from '@/components/auth-route-guard'
import { requireRouteRole } from '@/lib/route-guard'

export default async function PetugasLayout({
	children
}: {
	children: ReactNode
}) {
	await requireRouteRole(['ADMIN', 'OPD'])

	return (
		<AuthRouteGuard allowedRoles={['ADMIN', 'OPD']}>{children}</AuthRouteGuard>
	)
}
