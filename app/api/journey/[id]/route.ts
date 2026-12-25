import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { deleteAsset } from '@/lib/server/cloudinary'
import { toJourneyView } from '@/lib/server/journey'
import { fail, badRequest } from '@/lib/server/respond'
import type { JourneyItem } from '@/lib/types'

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await request.json()

    const update: Record<string, unknown> = {}
    if (typeof body.title === 'string') {
      const title = body.title.trim()
      if (!title) return badRequest('Title cannot be empty')
      update.title = title
    }
    if ('era' in body) update.era = body.era ? String(body.era).trim() : null
    if ('caption' in body) update.caption = body.caption ? String(body.caption).trim() : null
    if ('isPublished' in body) update.is_published = Boolean(body.isPublished)

    if (Object.keys(update).length === 0) return badRequest('Nothing to update')

    const { data, error } = await supabaseAdmin
      .from('journey_items')
      .update(update)
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ item: toJourneyView(data as JourneyItem) })
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  try {
    await requireAdmin()
    const { id } = await params

    const { data, error } = await supabaseAdmin
      .from('journey_items')
      .delete()
      .eq('id', id)
      .select('cloudinary_id')
      .single()

    if (error) throw error

    try {
      await deleteAsset(data.cloudinary_id)
    } catch (assetError) {
      console.error('Journey item deleted but Cloudinary asset remains:', assetError)
    }

    revalidatePath('/', 'layout')
    return NextResponse.json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
