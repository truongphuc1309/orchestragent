import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { onWorkspaceGone, queryClient, shouldRetry } from '@/app/queryClient'
import { ApiError } from '@/shared/api/errors'

describe('shouldRetry', () => {
  it('retries temporary trouble twice', () => {
    const unavailable = new ApiError({ status: 503, code: 'auth.unavailable' })
    expect(shouldRetry(0, unavailable)).toBe(true)
    expect(shouldRetry(1, unavailable)).toBe(true)
    expect(shouldRetry(2, unavailable)).toBe(false)
    expect(shouldRetry(0, new ApiError({ status: 0 }))).toBe(true)
  })

  it.each([401, 404, 409, 429, 500])('never retries status %i', (status) => {
    expect(shouldRetry(0, new ApiError({ status }))).toBe(false)
  })

  it('never retries other errors (an answer of the wrong shape)', () => {
    expect(shouldRetry(0, new Error('parse'))).toBe(false)
  })
})

describe('queryClient', () => {
  it('uses the retry rule for queries and never retries mutations', () => {
    const options = queryClient.getDefaultOptions()
    expect(options.queries?.retry).toBe(shouldRetry)
    expect(options.queries?.staleTime).toBe(30_000)
    expect(options.mutations?.retry).toBe(false)
  })
})

describe('onWorkspaceGone', () => {
  it('fetches the workspace list again when a workspace is gone', () => {
    const client = new QueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    onWorkspaceGone(client, new ApiError({ status: 404, code: 'workspace.not_found' }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['workspaces'], exact: true })
  })

  it.each([
    new ApiError({ status: 404, code: 'invitation.not_found' }),
    new ApiError({ status: 403, code: 'member.forbidden' }),
    new Error('parse'),
  ])('ignores other failures', (error) => {
    const client = new QueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    onWorkspaceGone(client, error)
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('is called for failed queries and mutations of the app', () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const gone = new ApiError({ status: 404, code: 'workspace.not_found' })
    const queryKey: readonly unknown[] = ['x']
    queryClient.getQueryCache().config.onError?.(gone, queryClient.getQueryCache().build(queryClient, { queryKey }))
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(queryClient.getMutationCache().config.onError).toBeTypeOf('function')
    invalidate.mockRestore()
  })
})
