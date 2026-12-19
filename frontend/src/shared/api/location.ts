/** Why the sign-in page is shown, when the app sends the person there itself. */
export type SignInNotice = 'signed_out' | 'session_ended'

/** The path and query of the page the person is on, to come back to after signing in. */
export function currentPath(): string {
  return window.location.pathname + window.location.search
}

/** A full page load (sign-in, sign-out): drops every piece of state the app holds in memory. */
export function goTo(url: string, target: Pick<Location, 'assign'> = window.location): void {
  target.assign(url)
}

/** The sign-in page address, with the page to come back to and the reason it is shown. */
export function signInUrl({ returnTo, notice }: { returnTo?: string; notice?: SignInNotice } = {}): string {
  const params = new URLSearchParams()
  if (returnTo !== undefined) params.set('returnTo', returnTo)
  if (notice !== undefined) params.set('notice', notice)
  const query = params.toString()
  return query === '' ? '/sign-in' : `/sign-in?${query}`
}
