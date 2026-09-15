import { createClient } from '@/lib/supabase/server'

export class NotAuthorized extends Error {
  status: number
  constructor(message: string, status = 401) {
    super(message)
    this.status = status
  }
}

/**
 * Any authenticated user is the admin.
 *
 * That is only safe because public signups are turned off in the Supabase
 * dashboard, so the only accounts that exist are ones deliberately created with
 * the service role key (see scripts/create-user.mjs). If signups are ever
 * re-enabled this check becomes worthless and anyone who registers gets the
 * dashboard, so SETUP.md makes verifying it a required step.
 */
export async function requireAdmin() {
  const supabase = await createClient()

  // getUser() verifies the token with Supabase on every call.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) throw new NotAuthorized('Sign in required')

  return user
}
