import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/server/supabase-admin'

/**
 * Supabase pauses free projects after 7 days with no requests. The public site
 * survives that (it is statically generated and keeps serving the cached page),
 * but the dashboard and the next deploy would not. One touch a day resets the
 * timer. Vercel Hobby allows exactly one cron run per day, which is plenty.
 */
export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  // Vercel sends this header automatically when CRON_SECRET is set.
  const secret = process.env.CRON_SECRET
  if (!secret && process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 500 })
  }
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { error } = await supabaseAdmin.from('pieces').select('id').limit(1)
  if (error) {
    console.error('Keepalive failed:', error)
    return NextResponse.json({ ok: false }, { status: 500 })
  }

  return NextResponse.json({ ok: true, at: new Date().toISOString() })
}
