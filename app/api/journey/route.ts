import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { verifyUploadedAsset } from '@/lib/server/cloudinary'
import { listAllJourney, nextJourneySortOrder, toJourneyView } from '@/lib/server/journey'
import { fail, badRequest } from '@/lib/server/respond'
import type { JourneyItem } from '@/lib/types'

export async function GET() {
  try {
    await requireAdmin()
    return NextResponse.json({ items: await listAllJourney() })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin()
    const body = await request.json()

    const title = String(body.title || '').trim()
    const cloudinaryId = String(body.cloudinaryId || '').trim()

    if (!title) return badRequest('Title is required')
    if (!cloudinaryId) return badRequest('Photo is required')

    const asset = await verifyUploadedAsset(cloudinaryId)

    const { data, error } = await supabaseAdmin
      .from('journey_items')
      .insert({
        title,
        era: body.era ? String(body.era).trim() : null,
        caption: body.caption ? String(body.caption).trim() : null,
        cloudinary_id: asset.cloudinaryId,
        width: asset.width,
        height: asset.height,
        sort_order: await nextJourneySortOrder(),
        is_published: body.isPublished !== false,
      })
      .select('*')
      .single()

    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ item: toJourneyView(data as JourneyItem) }, { status: 201 })
  } catch (error) {
    return fail(error)
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin()
    const body = await request.json()
    const ids: string[] = Array.isArray(body.ids) ? body.ids : []
    if (ids.length === 0) return badRequest('ids is required')

    const results = await Promise.all(
      ids.map((id, index) =>
        supabaseAdmin.from('journey_items').update({ sort_order: index }).eq('id', id)
      )
    )
    const failed = results.find((r) => r.error)
    if (failed?.error) throw failed.error

    revalidatePath('/', 'layout')
    return NextResponse.json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
