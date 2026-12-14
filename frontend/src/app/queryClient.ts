import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api/errors'

const MAX_RETRIES = 2

/**
 * Only temporary trouble is retried (server unavailable, network down). A refused session, a missing resource or a
 * response of the wrong shape will not change by asking again.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return error instanceof ApiError && error.retryable && failureCount < MAX_RETRIES
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, staleTime: 30_000 },
    mutations: { retry: false },
  },
})
