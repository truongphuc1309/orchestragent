import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError, isApiError } from '@/shared/api/errors'

const MAX_RETRIES = 2

/**
 * Only temporary trouble is retried (server unavailable, network down). A refused session, a missing resource or a
 * response of the wrong shape will not change by asking again.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return error instanceof ApiError && error.retryable && failureCount < MAX_RETRIES
}

/**
 * A request about a workspace answered "not found": the person was removed (or the workspace is gone) while its page
 * was open. Fetching the list again drops it, and the workspace page then says "Workspace not found".
 */
export function onWorkspaceGone(client: QueryClient, error: unknown): void {
  if (isApiError(error, 404, 'workspace.not_found')) {
    void client.invalidateQueries({ queryKey: ['workspaces'], exact: true })
  }
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error) => onWorkspaceGone(queryClient, error) }),
  mutationCache: new MutationCache({ onError: (error) => onWorkspaceGone(queryClient, error) }),
  defaultOptions: {
    queries: { retry: shouldRetry, staleTime: 30_000 },
    mutations: { retry: false },
  },
})
