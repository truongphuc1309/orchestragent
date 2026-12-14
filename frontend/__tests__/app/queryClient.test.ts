import { describe, expect, it } from 'vitest'
import { queryClient, shouldRetry } from '@/app/queryClient'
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
