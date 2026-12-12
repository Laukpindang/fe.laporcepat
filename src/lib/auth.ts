import { prismaAdapter } from 'better-auth/adapters/prisma'
import { betterAuth } from 'better-auth/minimal'
import { db } from './prisma'

export const auth = betterAuth({
	database: prismaAdapter(db, { provider: 'postgresql' }),
	emailAndPassword: { enabled: true }
})
