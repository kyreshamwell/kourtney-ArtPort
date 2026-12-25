import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { getSiteContent } from '@/lib/server/pieces'
import { PORTRAIT_KEY, portraitView } from '@/lib/server/portrait'
import { fail, badRequest } from '@/lib/server/respond'

const EDITABLE_KEYS = ['bio', 'statement', 'contact', 'email', 'instagram', 'location', 'commissions']

export async function GET() {
  try {
    await requireAdmin()
    const content = await getSiteContent()
    return NextResponse.json({ content, portrait: portraitView(content[PORTRAIT_KEY]) })
  } catch (error) {
    return fail(error)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin()
    const body = await request.json()

    const updates = EDITABLE_KEYS.filter((key) => key in body).map((key) => ({
      key,
      value: String(body[key] ?? ''),
    }))

    if (updates.length === 0) return badRequest('Nothing to update')

    const { error } = await supabaseAdmin.from('site_content').upsert(updates, { onConflict: 'key' })
    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ content: await getSiteContent() })
  } catch (error) {
    return fail(error)
  }
}
