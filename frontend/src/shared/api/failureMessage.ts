import { ApiError } from './errors'

/** Temporary trouble, or the server's own words when it gave a reason, or a generic message. */
export function failureMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.retryable) return 'Orchestragent is temporarily unavailable. Try again in a moment.'
    if (error.detail !== null && error.code !== null && error.status < 500) return error.detail
  }
  return fallback
}
