import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseKey) {
	throw new Error('Environment variables not set')
}

export const supabaseAdmin = createClient(supabaseUrl, supabaseKey, {
	auth: {
		persistSession: false,
		autoRefreshToken: false
	}
})
