import { Loader2 } from 'lucide-react'
import { Navigate } from 'react-router'
import { HOME_PAGE, useWorkspaces, workspacePath } from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'

/**
 * Sends the person to a page of the workspace they opened last (the server lists it first), or to onboarding when they
 * have none: the root address, `/profile` and `/computers` (design D10, D11).
 */
export function LastWorkspaceRedirect({ page = HOME_PAGE }: { page?: typeof HOME_PAGE | 'machines' | 'settings/profile' }) {
  const workspaces = useWorkspaces()

  if (workspaces.isPending) {
    return (
      <main className="flex min-h-svh items-center justify-center text-muted-foreground">
        <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        <span className="sr-only">Loading</span>
      </main>
    )
  }
  if (workspaces.isError) {
    return (
      <main className="flex min-h-svh items-center justify-center p-6">
        <Notice
          tone="danger"
          className="max-w-md"
          action={
            <Button size="sm" onClick={() => void workspaces.refetch()}>
              Try again
            </Button>
          }
        >
          {workspaces.error instanceof ApiError && workspaces.error.retryable
            ? 'Orchestragent is temporarily unavailable. Try again in a moment.'
            : 'Could not load your workspaces.'}
        </Notice>
      </main>
    )
  }
  const last = workspaces.data[0]
  return <Navigate replace to={last === undefined ? '/onboarding' : `${workspacePath(last.key)}/${page}`} />
}
