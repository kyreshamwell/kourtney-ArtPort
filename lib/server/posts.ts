import { supabaseAdmin } from './supabase-admin'
import type { Post, PostView } from '@/lib/types'

export function toPostView(post: Post): PostView {
  return {
    id: post.id,
    title: post.title,
    body: post.body,
    isPublished: post.is_published,
    createdAt: post.created_at,
  }
}

/** Returns published message board posts. Gracefully returns [] before migration-v2.sql runs. */
export async function listPublishedPosts(limit = 10): Promise<PostView[]> {
  const { data, error } = await supabaseAdmin
    .from('posts')
    .select('*')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    if (error.code === '42P01' || error.message?.includes('posts')) return []
    throw error
  }
  return (data as Post[]).map(toPostView)
}

export async function listAllPosts(): Promise<PostView[]> {
  const { data, error } = await supabaseAdmin
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    if (error.code === '42P01' || error.message?.includes('posts')) return []
    throw error
  }
  return (data as Post[]).map(toPostView)
}
