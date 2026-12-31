import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Role } from '@/generated/prisma/enums'
import { auth } from '@/lib/auth'
import { db } from '@/lib/prisma'

export function getRoleHomePath(role: Role): string {
	switch (role) {
		case 'ADMIN':
			return '/admin'
		case 'OPD':
			return '/petugas'
		case 'PELAPOR':
			return '/profil'
	}
}

export async function requireRouteRole(allowedRoles: readonly Role[]) {
	const session = await auth.api.getSession({
		headers: await headers()
	})

	if (!session?.user) {
		redirect('/login')
	}

	const dbUser = await db.user.findUnique({
		where: { id: session.user.id },
		select: {
			id: true,
			role: true,
			isActive: true
		}
	})

	if (!dbUser || !dbUser.isActive) {
		redirect('/login')
	}

	if (!allowedRoles.includes(dbUser.role)) {
		redirect(getRoleHomePath(dbUser.role))
	}

	return dbUser
}
