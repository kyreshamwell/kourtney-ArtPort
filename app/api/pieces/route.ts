import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { verifyUploadedAsset } from '@/lib/server/cloudinary'
import { listAll, toView, uniqueSlug, nextSortOrder } from '@/lib/server/pieces'
import { fail, badRequest } from '@/lib/server/respond'
import { parseMonth, parseYear } from '@/lib/dates'
import type { Piece } from '@/lib/types'

export async function GET() {
  try {
    await requireAdmin()
    return NextResponse.json({ pieces: await listAll() })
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
    if (!cloudinaryId) return badRequest('Image is required')

    // Dimensions and existence come from Cloudinary, not from the request body.
    const asset = await verifyUploadedAsset(cloudinaryId)

    const month = parseMonth(body.month)
    const year = parseYear(body.year)

    const { data, error } = await supabaseAdmin
      .from('pieces')
      .insert({
        slug: await uniqueSlug(title),
        title,
        medium: body.medium ? String(body.medium).trim() : null,
        month,
        year,
        dimensions: body.dimensions ? String(body.dimensions).trim() : null,
        description: body.description ? String(body.description).trim() : null,
        cloudinary_id: asset.cloudinaryId,
        width: asset.width,
        height: asset.height,
        sort_order: await nextSortOrder(),
        is_published: body.isPublished !== false,
      })
      .select('*')
      .single()

    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ piece: toView(data as Piece) }, { status: 201 })
  } catch (error) {
    return fail(error)
  }
}

/** Batch reorder: the admin sends the full list of ids in display order. */
export async function PUT(request: NextRequest) {
  try {
    await requireAdmin()
    const body = await request.json()
    const ids: string[] = Array.isArray(body.ids) ? body.ids : []

    if (ids.length === 0) return badRequest('ids is required')

    const results = await Promise.all(
      ids.map((id, index) =>
        supabaseAdmin.from('pieces').update({ sort_order: index }).eq('id', id)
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
