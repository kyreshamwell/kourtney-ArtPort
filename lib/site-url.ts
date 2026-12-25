const DEFAULT_SITE_URL = 'https://kourtneyshamwell.vercel.app'

/**
 * Safely normalize NEXT_PUBLIC_SITE_URL so a bare domain without https://
 * never throws inside `new URL(...)` at module load.
 */
export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || '').trim()
  if (!raw) return DEFAULT_SITE_URL
  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  try {
    return new URL(normalized).origin
  } catch {
    return DEFAULT_SITE_URL
  }
}

export function getSiteHost(): string {
  return new URL(getSiteUrl()).host
}
