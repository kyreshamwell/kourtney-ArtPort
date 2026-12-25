import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { toPostView } from '@/lib/server/posts'
import { fail, badRequest } from '@/lib/server/respond'
import type { Post } from '@/lib/types'

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: NextRequest, { params }: Context) {
  try {
    await requireAdmin()
    const { id } = await params
    const body = await request.json()

    const update: Record<string, unknown> = {}
    if ('title' in body) update.title = body.title ? String(body.title).trim() : null
    if (typeof body.body === 'string') {
      const text = body.body.trim()
      if (!text) return badRequest('Message text cannot be empty')
      update.body = text
    }
    if ('isPublished' in body) update.is_published = Boolean(body.isPublished)

    if (Object.keys(update).length === 0) return badRequest('Nothing to update')

    const { data, error } = await supabaseAdmin
      .from('posts')
      .update(update)
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ post: toPostView(data as Post) })
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  try {
    await requireAdmin()
    const { id } = await params

    const { error } = await supabaseAdmin.from('posts').delete().eq('id', id)
    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
