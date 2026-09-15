import { cache } from 'react'
import { listPublished, getSiteContent } from './pieces'
import type { PieceView, SiteContent } from '@/lib/types'

export type SiteData = {
  pieces: PieceView[]
  content: SiteContent
  /** Set when the database could not be reached, so the shell can say so. */
  error: string | null
}

/**
 * One fetch per request, shared by the layout and whichever page is rendering.
 * React's cache() dedupes it, so the rails and the main pane do not each hit
 * Supabase.
 *
 * Failures are caught rather than thrown. A dead or paused database should
 * leave a readable site with an honest notice in the status bar, not a 500 --
 * free Supabase projects pause after a week of no traffic, and the first sign
 * of that should not be a blank page.
 */
export const getSiteData = cache(async (): Promise<SiteData> => {
  try {
    const [pieces, content] = await Promise.all([listPublished(), getSiteContent()])
    return { pieces, content, error: null }
  } catch (error) {
    console.error('Could not load site data:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return { pieces: [], content: {}, error: message }
  }
})
