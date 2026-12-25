export const DEFAULT_EMAIL = 'kourtdoesart@gmail.com'
export const DEFAULT_INSTAGRAM = 'https://www.instagram.com/kourtdoesart'

export function parseInstagram(raw?: string): { href: string; label: string } | null {
  const value = (raw || '').trim()
  if (!value) return null

  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value)
      const handle = url.pathname.replace(/^\/+|\/+$/g, '').split('/')[0]
      if (url.hostname.toLowerCase().includes('instagram.com') && handle) {
        return {
          href: `https://www.instagram.com/${encodeURIComponent(handle)}`,
          label: `@${handle}`,
        }
      }
      return { href: url.toString(), label: handle ? `@${handle}` : value }
    } catch {
      return null
    }
  }

  const handle = value.replace(/^@+/, '').replace(/\/+$/, '')
  if (!handle) return null
  return {
    href: `https://www.instagram.com/${encodeURIComponent(handle)}`,
    label: `@${handle}`,
  }
}

/**
 * Resolves the active email and Instagram links from site_content.
 * Uses the dedicated keys if present; falls back to defaults until saved.
 */
export function resolveSocialLinks(content: Record<string, string>) {
  const hasEmailKey = 'email' in content
  const legacyContact = (content.contact || '').trim()
  const rawEmail = hasEmailKey
    ? (content.email || '').trim()
    : legacyContact.includes('@') && !legacyContact.includes(' ')
      ? legacyContact
      : DEFAULT_EMAIL

  const hasIgKey = 'instagram' in content
  const rawIg = hasIgKey ? (content.instagram || '').trim() : DEFAULT_INSTAGRAM

  return {
    email: rawEmail || null,
    instagram: parseInstagram(rawIg),
  }
}
