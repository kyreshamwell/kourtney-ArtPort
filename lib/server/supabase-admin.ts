import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !serviceRoleKey) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY (or the Supabase URL) is missing')
}

/**
 * Bypasses row level security. Server-only: importing this into a client
 * component leaks full database access. Every write in the app goes through it,
 * behind requireAdmin().
 */
export const supabaseAdmin = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
