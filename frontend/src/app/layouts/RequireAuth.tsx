import { Loader2 } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useMe } from '@/features/auth'
import { ApiError, isApiError } from '@/shared/api/errors'
import { signInUrl } from '@/shared/api/location'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'

/**
 * Lets only signed-in people through (the session is `GET /api/me`). Nobody signed in: the sign-in page, with the
 * requested page (path and query) to come back to. A temporary failure shows an error with "Try again" and never
 * signs anyone out.
 */
export function RequireAuth() {
  const location = useLocation()
  const me = useMe()

  if (me.isPending) {
    return (
      <main className="flex min-h-svh items-center justify-center text-muted-foreground">
        <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        <span className="sr-only">Loading</span>
      </main>
    )
  }

  if (me.isError) {
    if (isApiError(me.error, 401)) {
      return <Navigate replace to={signInUrl({ returnTo: location.pathname + location.search })} />
    }
    return (
      <main className="flex min-h-svh items-center justify-center p-6">
        <Notice
          tone="danger"
          className="max-w-md"
          action={
            <Button size="sm" onClick={() => void me.refetch()}>
              Try again
            </Button>
          }
        >
          {me.error instanceof ApiError && me.error.retryable
            ? 'Orchestragent is temporarily unavailable. Try again in a moment.'
            : 'Could not load your account.'}
        </Notice>
      </main>
    )
  }

  return <Outlet />
}
