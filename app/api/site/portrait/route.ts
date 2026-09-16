import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { deleteAsset, verifyUploadedAsset } from '@/lib/server/cloudinary'
import { PORTRAIT_KEY, portraitView } from '@/lib/server/portrait'
import { fail, badRequest } from '@/lib/server/respond'

async function currentPortraitId() {
  const { data, error } = await supabaseAdmin
    .from('site_content')
    .select('value')
    .eq('key', PORTRAIT_KEY)
    .maybeSingle()
  if (error) throw error
  return data?.value || null
}

/**
 * Remove the previous photo from Cloudinary once it has been replaced.
 * Guarded so it can never destroy an asset that a piece of artwork still uses.
 * Best effort: a leftover file is clutter, not a broken page.
 */
async function discard(cloudinaryId: string | null) {
  if (!cloudinaryId) return
  const { count } = await supabaseAdmin
    .from('pieces')
    .select('id', { count: 'exact', head: true })
    .eq('cloudinary_id', cloudinaryId)
  if (count) return
  try {
    await deleteAsset(cloudinaryId)
  } catch (error) {
    console.error('Old portrait could not be deleted from Cloudinary:', error)
  }
}

/** Set her photo. The browser has already uploaded the file to Cloudinary. */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin()
    const body = await request.json()
    const cloudinaryId = String(body.cloudinaryId || '').trim()
    if (!cloudinaryId) return badRequest('No photo was uploaded')

    // Confirms the file exists, sits in our folder, and is access-restricted.
    const asset = await verifyUploadedAsset(cloudinaryId)
    const previous = await currentPortraitId()

    const { error } = await supabaseAdmin
      .from('site_content')
      .upsert({ key: PORTRAIT_KEY, value: asset.cloudinaryId }, { onConflict: 'key' })
    if (error) throw error

    if (previous !== asset.cloudinaryId) await discard(previous)

    revalidatePath('/', 'layout')
    return NextResponse.json({ portrait: portraitView(asset.cloudinaryId) })
  } catch (error) {
    return fail(error)
  }
}

/** Remove her photo. The about page simply stops showing one. */
export async function DELETE() {
  try {
    await requireAdmin()
    const previous = await currentPortraitId()

    const { error } = await supabaseAdmin
      .from('site_content')
      .upsert({ key: PORTRAIT_KEY, value: '' }, { onConflict: 'key' })
    if (error) throw error

    await discard(previous)

    revalidatePath('/', 'layout')
    return NextResponse.json({ portrait: null })
  } catch (error) {
    return fail(error)
  }
}
