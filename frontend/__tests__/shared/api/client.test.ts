import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { apiRequest, apiSend } from '@/shared/api/client'
import { ApiError } from '@/shared/api/errors'
import { goTo } from '@/shared/api/location'
import { apiUrl, noContent, problem, server } from '../../support/server'

vi.mock('@/shared/api/location', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/location')>()),
  goTo: vi.fn(),
}))

const thingSchema = z.object({ name: z.string() })

let refreshes = 0
let refreshAnswer: () => Response | Promise<Response> = noContent

beforeEach(() => {
  refreshes = 0
  refreshAnswer = noContent
  vi.mocked(goTo).mockClear()
  server.use(
    http.post('/api/auth/refresh', () => {
      refreshes += 1
      return refreshAnswer()
    }),
  )
})

/** A resource whose first `expiredAnswers` calls answer 401 token_expired, then 200. */
function expiringThing(expiredAnswers: number) {
  const calls = { count: 0 }
  server.use(
    http.get('/api/thing', () => {
      calls.count += 1
      return calls.count <= expiredAnswers ? problem(401, 'auth.token_expired') : HttpResponse.json({ name: 'ok' })
    }),
  )
  return calls
}

describe('apiRequest', () => {
  it('parses the answer with the schema', async () => {
    server.use(http.get('/api/thing', () => HttpResponse.json({ name: 'ok', extra: 1 })))
    await expect(apiRequest('/api/thing', thingSchema)).resolves.toEqual({ name: 'ok' })
    expect(refreshes).toBe(0)
  })

  it('rejects an answer of the wrong shape', async () => {
    server.use(http.get('/api/thing', () => HttpResponse.json({ title: 'ok' })))
    await expect(apiRequest('/api/thing', thingSchema)).rejects.toBeInstanceOf(z.ZodError)
  })

  it('throws the problem of a failed answer as an ApiError', async () => {
    server.use(http.get('/api/thing', () => problem(404, 'thing.not_found')))
    await expect(apiRequest('/api/thing', thingSchema)).rejects.toMatchObject({ status: 404, code: 'thing.not_found' })
  })

  it('refreshes once on an expired access token and sends the request again', async () => {
    const calls = expiringThing(1)
    await expect(apiRequest('/api/thing', thingSchema)).resolves.toEqual({ name: 'ok' })
    expect(refreshes).toBe(1)
    expect(calls.count).toBe(2)
  })

  it('causes exactly one refresh when several requests fail together', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    refreshAnswer = async () => {
      await gate
      return noContent()
    }
    let expired = 0
    server.use(
      http.get('/api/thing', () => {
        // Each of the three first calls is refused; the calls sent after the refresh succeed.
        if (expired < 3) {
          expired += 1
          if (expired === 3) setTimeout(release, 0)
          return problem(401, 'auth.token_expired')
        }
        return HttpResponse.json({ name: 'ok' })
      }),
    )
    const results = await Promise.all([
      apiRequest('/api/thing', thingSchema),
      apiRequest('/api/thing', thingSchema),
      apiRequest('/api/thing', thingSchema),
    ])
    expect(results).toEqual([{ name: 'ok' }, { name: 'ok' }, { name: 'ok' }])
    expect(refreshes).toBe(1)
  })

  it('retries only once: a second expired answer is thrown', async () => {
    const calls = expiringThing(2)
    await expect(apiRequest('/api/thing', thingSchema)).rejects.toMatchObject({ status: 401, code: 'auth.token_expired' })
    expect(refreshes).toBe(1)
    expect(calls.count).toBe(2)
  })

  it('retries the request when another tab renewed the session first (409)', async () => {
    refreshAnswer = () => problem(409, 'auth.refresh_superseded')
    const calls = expiringThing(1)
    await expect(apiRequest('/api/thing', thingSchema)).resolves.toEqual({ name: 'ok' })
    expect(calls.count).toBe(2)
    expect(goTo).not.toHaveBeenCalled()
  })

  it('sends the person to sign-in when the refresh is refused, without retrying', async () => {
    window.history.pushState({}, '', '/computers')
    refreshAnswer = () => problem(401, 'auth.unauthenticated')
    const calls = expiringThing(1)
    await expect(apiRequest('/api/thing', thingSchema)).rejects.toMatchObject({ status: 401 })
    expect(goTo).toHaveBeenCalledWith('/sign-in?returnTo=%2Fcomputers&notice=session_ended')
    expect(calls.count).toBe(1)
    window.history.pushState({}, '', '/')
  })

  it('keeps the session and throws a retryable error when the refresh answers 503', async () => {
    refreshAnswer = () => problem(503, 'auth.unavailable', { 'Retry-After': '10' })
    const calls = expiringThing(1)
    const error = await apiRequest('/api/thing', thingSchema).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 503, code: 'auth.unavailable', retryable: true, retryAfterSeconds: 10 })
    expect(goTo).not.toHaveBeenCalled()
    expect(calls.count).toBe(1)
  })

  it('keeps the session when the request itself answers 503', async () => {
    server.use(http.get('/api/thing', () => problem(503, 'auth.unavailable')))
    await expect(apiRequest('/api/thing', thingSchema)).rejects.toMatchObject({ status: 503, retryable: true })
    expect(refreshes).toBe(0)
    expect(goTo).not.toHaveBeenCalled()
  })

  it('does not refresh on any other 401: the caller decides (for example the route guard)', async () => {
    server.use(http.get('/api/thing', () => problem(401, 'auth.unauthenticated')))
    await expect(apiRequest('/api/thing', thingSchema)).rejects.toMatchObject({
      status: 401,
      code: 'auth.unauthenticated',
    })
    expect(refreshes).toBe(0)
    expect(goTo).not.toHaveBeenCalled()
  })
})

describe('apiSend', () => {
  it('resolves on 204', async () => {
    server.use(http.delete('/api/thing', () => noContent()))
    await expect(apiSend('/api/thing', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('sends the write again with its body after a refresh', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post('/api/thing', async ({ request }) => {
        bodies.push(await request.json())
        return bodies.length === 1 ? problem(401, 'auth.token_expired') : noContent()
      }),
    )
    await apiSend('/api/thing', { method: 'POST', body: { name: 'x' } })
    expect(bodies).toEqual([{ name: 'x' }, { name: 'x' }])
    expect(refreshes).toBe(1)
  })

  it('sends a file again after a refresh', async () => {
    const answers = [problem(401, 'auth.token_expired'), noContent(), noContent()]
    const sent = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answers.shift() ?? noContent())
    const form = new FormData()
    form.set('file', new File(['picture'], 'me.png', { type: 'image/png' }))
    await apiSend('/api/thing', { method: 'PUT', body: form })
    const calls = sent.mock.calls.map(([url, init]) => [String(url), init?.body])
    sent.mockRestore()
    expect(calls).toEqual([
      [apiUrl('/api/thing'), form],
      [apiUrl('/api/auth/refresh'), undefined],
      [apiUrl('/api/thing'), form],
    ])
  })

  it('throws a failed write', async () => {
    server.use(http.post('/api/thing', () => problem(409, 'thing.conflict')))
    await expect(apiSend('/api/thing', { method: 'POST' })).rejects.toMatchObject({ status: 409 })
  })
})
