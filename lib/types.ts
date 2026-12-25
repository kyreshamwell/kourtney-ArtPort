export type Piece = {
  id: string
  slug: string
  title: string
  medium: string | null
  month: number | null
  year: number | null
  dimensions: string | null
  description: string | null
  cloudinary_id: string
  width: number
  height: number
  sort_order: number
  is_published: boolean
  created_at: string
  updated_at: string
}

/** What the browser is allowed to see: signed URLs, never the raw asset id. */
export type PieceView = {
  id: string
  slug: string
  title: string
  medium: string | null
  month: number | null
  year: number | null
  dimensions: string | null
  description: string | null
  width: number
  height: number
  sortOrder: number
  isPublished: boolean
  thumbUrl: string
  displayUrl: string
  /** 1200x630 derivative, for the link preview card. */
  ogUrl: string
  /** Tiny blurred version, painted behind the real image while it loads. */
  placeholderUrl: string
}

export type Post = {
  id: string
  title: string | null
  body: string
  is_published: boolean
  created_at: string
  updated_at: string
}

export type PostView = {
  id: string
  title: string | null
  body: string
  isPublished: boolean
  createdAt: string
}

export type JourneyItem = {
  id: string
  title: string
  era: string | null
  caption: string | null
  cloudinary_id: string
  width: number
  height: number
  sort_order: number
  is_published: boolean
  created_at: string
  updated_at: string
}

export type JourneyItemView = {
  id: string
  title: string
  era: string | null
  caption: string | null
  width: number
  height: number
  sortOrder: number
  isPublished: boolean
  imageUrl: string
  placeholderUrl: string
}

export type SiteContent = Record<string, string>
