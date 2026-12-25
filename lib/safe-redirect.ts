/**
 * Sanitizes post-login redirect targets to prevent open redirects.
 * Only allows same-origin relative paths starting with a single '/'.
 */
export function safeRedirectPath(raw: string | null | undefined, fallback = '/admin'): string {
  if (!raw) return fallback
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback
  }
  return trimmed
}
