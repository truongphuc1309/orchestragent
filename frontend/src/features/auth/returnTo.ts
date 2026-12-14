/**
 * The page to come back to after signing in, only when it is a page of this app: one leading `/`, not `//`
 * (another host), no `\\` (browsers read it as `/`), no control characters (browsers drop tabs and line breaks, so
 * `/<tab>/evil.com` would become `//evil.com`). Anything else becomes `/`. The server applies the same rule
 * (`ReturnPath`, design D1); this copy keeps the sign-in link clean.
 */
export function safeReturnTo(value: string | null | undefined): string {
  if (value === null || value === undefined) return '/'
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/'
  for (const char of value) {
    const code = char.charCodeAt(0)
    if (code < 0x20 || code === 0x7f) return '/'
  }
  return value
}

/** Where the "Sign in with Google" link goes: the server starts Google sign-in and comes back to `returnTo`. */
export function googleSignInUrl(returnTo: string | null | undefined): string {
  return `/oauth2/authorization/google?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`
}
