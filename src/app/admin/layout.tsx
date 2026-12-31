import type { ReactNode } from 'react'
import { AuthRouteGuard } from '@/components/auth-route-guard'
import { requireRouteRole } from '@/lib/route-guard'

export default async function AdminLayout({
	children
}: {
	children: ReactNode
}) {
	await requireRouteRole(['ADMIN'])

	return <AuthRouteGuard allowedRoles={['ADMIN']}>{children}</AuthRouteGuard>
}
