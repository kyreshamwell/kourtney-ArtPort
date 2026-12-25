import { supabaseAdmin } from './supabase-admin'
import { imageUrl } from './cloudinary'
import type { Piece, PieceView, SiteContent } from '@/lib/types'

export function toView(piece: Piece): PieceView {
  return {
    id: piece.id,
    slug: piece.slug,
    title: piece.title,
    medium: piece.medium,
    month: piece.month ?? null,
    year: piece.year,
    dimensions: piece.dimensions,
    description: piece.description,
    width: piece.width,
    height: piece.height,
    sortOrder: piece.sort_order,
    isPublished: piece.is_published,
    thumbUrl: imageUrl(piece.cloudinary_id, 'thumb'),
    displayUrl: imageUrl(piece.cloudinary_id, 'display'),
    ogUrl: imageUrl(piece.cloudinary_id, 'og'),
    placeholderUrl: imageUrl(piece.cloudinary_id, 'placeholder'),
  }
}

/** Published pieces, in her chosen order. Used by the public pages. */
export async function listPublished(): Promise<PieceView[]> {
  const { data, error } = await supabaseAdmin
    .from('pieces')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data as Piece[]).map(toView)
}

/** Everything, published or not. Admin only. */
export async function listAll(): Promise<PieceView[]> {
  const { data, error } = await supabaseAdmin
    .from('pieces')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data as Piece[]).map(toView)
}

export async function findBySlug(slug: string): Promise<PieceView | null> {
  const { data, error } = await supabaseAdmin
    .from('pieces')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle()

  if (error) throw error
  return data ? toView(data as Piece) : null
}

export async function getSiteContent(): Promise<SiteContent> {
  const { data, error } = await supabaseAdmin.from('site_content').select('key, value')
  if (error) throw error

  return Object.fromEntries((data || []).map((row) => [row.key, row.value]))
}

function slugify(value: string) {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)

  return base || 'untitled'
}

/** Slugs are public URLs, so they have to be unique. Append -2, -3, ... */
export async function uniqueSlug(title: string) {
  const base = slugify(title)

  const { data, error } = await supabaseAdmin
    .from('pieces')
    .select('slug')
    .like('slug', `${base}%`)

  if (error) throw error

  const taken = new Set((data || []).map((row) => row.slug))
  if (!taken.has(base)) return base

  let n = 2
  while (taken.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}

/** New pieces land at the top of the grid. */
export async function nextSortOrder() {
  const { data, error } = await supabaseAdmin
    .from('pieces')
    .select('sort_order')
    .order('sort_order', { ascending: true })
    .limit(1)

  if (error) throw error
  const lowest = data?.[0]?.sort_order ?? 0
  return lowest - 1
}
