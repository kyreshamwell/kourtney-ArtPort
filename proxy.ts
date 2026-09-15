import type { NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'

/**
 * Next 16 calls this file proxy.ts; older docs call it middleware.ts.
 * It refreshes the Supabase session and guards the admin surfaces.
 *
 * This is defence in depth, not the real gate. Every write route also calls
 * requireAdmin() itself, because a check that lives only in middleware is a
 * check you can forget to apply.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  matcher: [
    // Everything except Next internals and static files.
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf)$).*)',
  ],
}
