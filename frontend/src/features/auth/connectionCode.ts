/** Letters of connection codes: no vowels, no look-alikes (design D7; the server's `ConnectionCode` is the truth). */
const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{8}$/

/**
 * A typed connection code as the server shows it (`WDJB-MJHT`), ignoring case, spaces and the dash; null when it
 * cannot be a code.
 */
export function normalizeConnectionCode(input: string): string | null {
  const compact = input.replace(/[\s-]/g, '').toUpperCase()
  return CODE.test(compact) ? `${compact.slice(0, 4)}-${compact.slice(4)}` : null
}
