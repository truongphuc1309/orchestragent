import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { googleSignInUrl } from '../returnTo'

/** Messages for the `?error=` values the server sets when Google sign-in fails (design D1, UI-SPEC 6.1). */
const ERRORS: Record<string, string> = {
  cancelled: 'Sign-in was cancelled. Try again.',
  unverified_email: "Your Google account's email is not verified.",
  domain_not_allowed: 'This Google account is not allowed here. Ask your administrator which accounts can sign in.',
}
const GENERIC_ERROR = 'Sign-in did not complete. Try again.'

/** Messages for the `?notice=` values the app itself sets when it sends someone here. */
const NOTICES: Record<string, string> = {
  signed_out: 'You signed out.',
  session_ended: 'Your session ended. Sign in again.',
}

/**
 * The content of the sign-in card: one "Sign in with Google" link (a full page load to the server, which talks to
 * Google), and the message the URL asks for. There is no other way to sign in.
 */
export function GoogleSignIn({
  returnTo,
  error,
  notice,
}: {
  returnTo: string | null
  error: string | null
  notice: string | null
}) {
  const [redirecting, setRedirecting] = useState(false)
  const errorText = error === null ? null : (ERRORS[error] ?? GENERIC_ERROR)
  const noticeText = errorText === null && notice !== null ? (NOTICES[notice] ?? null) : null

  return (
    <>
      <h1 className="text-center text-xl leading-6 font-semibold">Sign in to Orchestragent</h1>
      {errorText !== null && <Notice tone="danger">{errorText}</Notice>}
      {noticeText !== null && <Notice tone="info">{noticeText}</Notice>}
      <Button asChild variant="primary" className="h-10 w-full">
        <a href={googleSignInUrl(returnTo)} aria-busy={redirecting || undefined} onClick={() => setRedirecting(true)}>
          {redirecting && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          Sign in with Google
        </a>
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Use your Google account. Orchestragent never sees your Google password.
      </p>
    </>
  )
}
