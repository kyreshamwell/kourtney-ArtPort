import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { deleteAsset } from '@/lib/server/cloudinary'
import { toView, uniqueSlug } from '@/lib/server/pieces'
import { fail, badRequest } from '@/lib/server/respond'
import { parseMonth, parseYear } from '@/lib/dates'
import type { Piece } from '@/lib/types'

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
    if ('medium' in body) update.medium = body.medium ? String(body.medium).trim() : null
    if ('dimensions' in body) update.dimensions = body.dimensions ? String(body.dimensions).trim() : null
    if ('description' in body) update.description = body.description ? String(body.description).trim() : null
    if ('isPublished' in body) update.is_published = Boolean(body.isPublished)

    if ('month' in body) {
      update.month = parseMonth(body.month)
    }

    if ('year' in body) {
      update.year = parseYear(body.year)
    }

    // Only mint a new slug on explicit request: changing it breaks shared links.
    if (body.regenerateSlug && typeof update.title === 'string') {
      update.slug = await uniqueSlug(update.title)
    }

    if (Object.keys(update).length === 0) return badRequest('Nothing to update')

    const { data, error } = await supabaseAdmin
      .from('pieces')
      .update(update)
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ piece: toView(data as Piece) })
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  try {
    await requireAdmin()
    const { id } = await params

    const { data, error } = await supabaseAdmin
      .from('pieces')
      .delete()
      .eq('id', id)
      .select('cloudinary_id')
      .single()

    if (error) throw error

    // Row first, asset second. A stray Cloudinary file is recoverable clutter;
    // a row pointing at a deleted asset is a broken image on the live site.
    try {
      await deleteAsset(data.cloudinary_id)
    } catch (assetError) {
      console.error('Row deleted but Cloudinary asset remains:', assetError)
    }

    revalidatePath('/', 'layout')
    return NextResponse.json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
