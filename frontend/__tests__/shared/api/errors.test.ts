import { describe, expect, it } from 'vitest'
import { ApiError, errorFromResponse, isApiError } from '@/shared/api/errors'

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/problem+json', ...headers } })
}

describe('errorFromResponse', () => {
  it('reads the status, the code and the detail of a problem body', async () => {
    const error = await errorFromResponse(json({ status: 404, code: 'device.not_found', detail: 'No such code' }, 404))
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: 'device.not_found', detail: 'No such code', retryAfterSeconds: null })
    expect(error.message).toBe('No such code')
  })

  it('falls back to the title when there is no detail', async () => {
    const error = await errorFromResponse(json({ title: 'Forbidden' }, 403))
    expect(error).toMatchObject({ status: 403, code: null, detail: 'Forbidden' })
  })

  it('keeps only the status of a body that is not a problem', async () => {
    const error = await errorFromResponse(new Response('<html>Bad gateway</html>', { status: 502 }))
    expect(error).toMatchObject({ status: 502, code: null, detail: null })
    expect(error.message).toBe('Request failed with status 502')
  })

  it('ignores fields of the wrong type', async () => {
    const error = await errorFromResponse(json({ code: 42 }, 500))
    expect(error.code).toBeNull()
  })

  it('reads Retry-After in seconds', async () => {
    const error = await errorFromResponse(json({ code: 'auth.unavailable' }, 503, { 'Retry-After': '30' }))
    expect(error.retryAfterSeconds).toBe(30)
  })

  it.each(['soon', '-5', ' '])('ignores a Retry-After of %j', async (value) => {
    const error = await errorFromResponse(json({ code: 'rate_limited' }, 429, { 'Retry-After': value }))
    expect(error.retryAfterSeconds).toBeNull()
  })
})

describe('ApiError', () => {
  it.each([
    [503, true],
    [0, true],
    [401, false],
    [404, false],
    [429, false],
    [500, false],
  ])('status %i is retryable: %s', (status, retryable) => {
    expect(new ApiError({ status }).retryable).toBe(retryable)
  })

  it('uses the code as message when there is no detail', () => {
    expect(new ApiError({ status: 409, code: 'device.not_pending' }).message).toBe('device.not_pending')
  })
})

describe('isApiError', () => {
  const error = new ApiError({ status: 401, code: 'auth.unauthenticated' })

  it('matches on the status alone', () => {
    expect(isApiError(error, 401)).toBe(true)
    expect(isApiError(error, 403)).toBe(false)
  })

  it('matches on the status and the code', () => {
    expect(isApiError(error, 401, 'auth.unauthenticated')).toBe(true)
    expect(isApiError(error, 401, 'auth.token_expired')).toBe(false)
  })

  it('is false for other errors', () => {
    expect(isApiError(new Error('boom'), 401)).toBe(false)
    expect(isApiError('401', 401)).toBe(false)
  })
})
