import { prismaAdapter } from 'better-auth/adapters/prisma'
import { betterAuth } from 'better-auth/minimal'
import { nextCookies } from 'better-auth/next-js'
import { db } from './prisma'

export const auth = betterAuth({
	database: prismaAdapter(db, { provider: 'postgresql' }),
	user: {
		additionalFields: {
			role: {
				type: 'string',
				required: false,
				defaultValue: 'PELAPOR',
				input: false,
				returned: true
			}
		}
	},
	plugins: [nextCookies()],
	emailAndPassword: { enabled: true }
})
