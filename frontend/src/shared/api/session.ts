import { errorFromResponse } from './errors'
import { send } from './http'
import { currentPath, goTo, signInUrl } from './location'

/**
 * Renewal of the browser session (design D5, D10). The access cookie lives 15 minutes; when the server answers
 * 401 `auth.token_expired`, the client calls `refreshSession` and tries the request again.
 *
 * - Every caller shares ONE refresh in flight, so several requests failing together cause one refresh.
 * - `generation` counts finished refreshes: a request sent before the last refresh ended does not refresh again,
 *   it only retries (the cookies are new already).
 * - 409 `auth.refresh_superseded`: another tab or request renewed first and its answer already set the cookies, so
 *   this counts as done.
 * - 401: the session is over (signed out, expired after 7 days, revoked). The page goes to sign-in, with the page
 *   to come back to, and the error is thrown so the caller stops.
 * - 503 `auth.unavailable` (or a network failure): thrown as a retryable ApiError; the session is kept.
 */
let inFlight: Promise<void> | null = null
let generation = 0

/** How many refreshes have finished; a request remembers it when sent and gives it to `refreshSession`. */
export function sessionGeneration(): number {
  return generation
}

export function refreshSession(seenGeneration?: number): Promise<void> {
  if (seenGeneration !== undefined && seenGeneration !== generation) return Promise.resolve()
  inFlight ??= runRefresh().finally(() => {
    inFlight = null
  })
  return inFlight
}

async function runRefresh(): Promise<void> {
  const response = await send('/api/auth/refresh', { method: 'POST' })
  if (response.ok) {
    generation += 1
    return
  }
  const error = await errorFromResponse(response)
  if (error.status === 409 && error.code === 'auth.refresh_superseded') {
    generation += 1
    return
  }
  if (error.status === 401) goTo(signInUrl({ returnTo: currentPath(), notice: 'session_ended' }))
  throw error
}
