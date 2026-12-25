export const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
] as const

export function monthName(month?: number | null): string | null {
  if (!month || month < 1 || month > 12) return null
  return MONTHS[month - 1]?.label ?? null
}

/** Formats artwork creation date as "March 2026", "2026", or "March". */
export function formatPieceDate(month?: number | null, year?: number | null): string | null {
  const m = monthName(month)
  const y = year ? String(year) : null
  if (m && y) return `${m} ${y}`
  return y || m || null
}

/** Strict parser for 1-12 month input; returns null when empty or invalid. */
export function parseMonth(raw: unknown): number | null {
  const text = String(raw ?? '').trim()
  if (!text) return null
  if (!/^\d{1,2}$/.test(text)) return null
  const n = Number.parseInt(text, 10)
  return n >= 1 && n <= 12 ? n : null
}

/** Strict parser for 4-digit year input; returns null when empty or invalid. */
export function parseYear(raw: unknown): number | null {
  const text = String(raw ?? '').trim()
  if (!text) return null
  if (!/^\d{4}$/.test(text)) return null
  const n = Number.parseInt(text, 10)
  return n >= 1900 && n <= 2100 ? n : null
}
