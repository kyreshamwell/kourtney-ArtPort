import { supabaseAdmin } from './supabase-admin'
import { imageUrl } from './cloudinary'
import type { JourneyItem, JourneyItemView } from '@/lib/types'

export function toJourneyView(item: JourneyItem): JourneyItemView {
  return {
    id: item.id,
    title: item.title,
    era: item.era,
    caption: item.caption,
    width: item.width,
    height: item.height,
    sortOrder: item.sort_order,
    isPublished: item.is_published,
    imageUrl: imageUrl(item.cloudinary_id, 'journey'),
    placeholderUrl: imageUrl(item.cloudinary_id, 'placeholder'),
  }
}

/** Returns published journey items. Gracefully returns [] if migration-v2.sql hasn't been run yet. */
export async function listPublishedJourney(): Promise<JourneyItemView[]> {
  const { data, error } = await supabaseAdmin
    .from('journey_items')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    if (error.code === '42P01' || error.message?.includes('journey_items')) return []
    throw error
  }
  return (data as JourneyItem[]).map(toJourneyView)
}

export async function listAllJourney(): Promise<JourneyItemView[]> {
  const { data, error } = await supabaseAdmin
    .from('journey_items')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    if (error.code === '42P01' || error.message?.includes('journey_items')) return []
    throw error
  }
  return (data as JourneyItem[]).map(toJourneyView)
}

export async function nextJourneySortOrder() {
  const { data, error } = await supabaseAdmin
    .from('journey_items')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)

  if (error) throw error
  const highest = data?.[0]?.sort_order ?? -1
  return highest + 1
}
