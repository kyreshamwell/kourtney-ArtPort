import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/server/auth'
import { supabaseAdmin } from '@/lib/server/supabase-admin'
import { listAllPosts, toPostView } from '@/lib/server/posts'
import { fail, badRequest } from '@/lib/server/respond'
import type { Post } from '@/lib/types'

export async function GET() {
  try {
    await requireAdmin()
    return NextResponse.json({ posts: await listAllPosts() })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin()
    const body = await request.json()

    const text = String(body.body || '').trim()
    if (!text) return badRequest('Message text is required')

    const title = body.title ? String(body.title).trim() : null

    const { data, error } = await supabaseAdmin
      .from('posts')
      .insert({
        title: title || null,
        body: text,
        is_published: body.isPublished !== false,
      })
      .select('*')
      .single()

    if (error) throw error

    revalidatePath('/', 'layout')
    return NextResponse.json({ post: toPostView(data as Post) }, { status: 201 })
  } catch (error) {
    return fail(error)
  }
}
