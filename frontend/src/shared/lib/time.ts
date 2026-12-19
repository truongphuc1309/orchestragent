const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const DATE = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric' })
const DATE_TIME = new Intl.DateTimeFormat('en', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** "Dec 13, 2026". */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso))
}

/** "Dec 13, 2026, 09:55 AM": the exact time, for tooltips. */
export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso))
}

/**
 * Relative under 7 days ("just now", "5 min ago", "3 h ago", "2 days ago"), the full date after (UI-SPEC section 7).
 * A time slightly in the future (clock skew) reads "just now".
 */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const elapsed = now.getTime() - new Date(iso).getTime()
  if (elapsed < MINUTE) return 'just now'
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} min ago`
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)} h ago`
  if (elapsed < 7 * DAY) {
    const days = Math.floor(elapsed / DAY)
    return days === 1 ? 'yesterday' : `${days} days ago`
  }
  return formatDate(iso)
}
