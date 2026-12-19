import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api/errors'
import { goTo } from '@/shared/api/location'
import { refreshSession, sessionGeneration } from '@/shared/api/session'
import { noContent, problem, server } from '../../support/server'

vi.mock('@/shared/api/location', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/location')>()),
  goTo: vi.fn(),
}))

let refreshes = 0

function answerRefreshWith(answer: () => Response) {
  server.use(
    http.post('/api/auth/refresh', () => {
      refreshes += 1
      return answer()
    }),
  )
}

beforeEach(() => {
  refreshes = 0
  vi.mocked(goTo).mockClear()
})

afterEach(() => {
  window.history.pushState({}, '', '/')
})

describe('refreshSession', () => {
  it('posts to the refresh endpoint with the CSRF header and counts the refresh', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-1; path=/'
    let header: string | null = null
    server.use(
      http.post('/api/auth/refresh', ({ request }) => {
        header = request.headers.get('X-XSRF-TOKEN')
        return noContent()
      }),
    )
    const before = sessionGeneration()
    await refreshSession()
    expect(header).toBe('csrf-1')
    expect(sessionGeneration()).toBe(before + 1)
  })

  it('shares one refresh between callers that ask at the same time', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.post('/api/auth/refresh', async () => {
        refreshes += 1
        await gate
        return noContent()
      }),
    )
    const all = Promise.all([refreshSession(), refreshSession(), refreshSession()])
    release()
    await all
    expect(refreshes).toBe(1)
  })

  it('refreshes again for a caller that comes after the previous refresh ended', async () => {
    answerRefreshWith(noContent)
    await refreshSession()
    await refreshSession()
    expect(refreshes).toBe(2)
  })

  it('does not refresh for a request sent before the last refresh ended', async () => {
    answerRefreshWith(noContent)
    const seen = sessionGeneration()
    await refreshSession(seen)
    await refreshSession(seen)
    expect(refreshes).toBe(1)
  })

  it('takes 409 refresh_superseded as done: another tab renewed the cookies', async () => {
    answerRefreshWith(() => problem(409, 'auth.refresh_superseded'))
    const before = sessionGeneration()
    await expect(refreshSession()).resolves.toBeUndefined()
    expect(sessionGeneration()).toBe(before + 1)
    expect(goTo).not.toHaveBeenCalled()
  })

  it('sends the person to sign-in with the current page when the session is over', async () => {
    window.history.pushState({}, '', '/w/acme/issues?view=list')
    answerRefreshWith(() => problem(401, 'auth.unauthenticated'))
    const error = await refreshSession().catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401 })
    expect(goTo).toHaveBeenCalledWith('/sign-in?returnTo=%2Fw%2Facme%2Fissues%3Fview%3Dlist&notice=session_ended')
  })

  it('keeps the session when the server is temporarily unavailable', async () => {
    answerRefreshWith(() => problem(503, 'auth.unavailable', { 'Retry-After': '5' }))
    const before = sessionGeneration()
    const error = await refreshSession().catch((caught: unknown) => caught)
    expect(error).toMatchObject({ status: 503, code: 'auth.unavailable', retryable: true })
    expect(goTo).not.toHaveBeenCalled()
    expect(sessionGeneration()).toBe(before)
  })

  it('lets the next caller try again after a failed refresh', async () => {
    answerRefreshWith(() => problem(503, 'auth.unavailable'))
    await refreshSession().catch(() => {})
    answerRefreshWith(noContent)
    await refreshSession()
    expect(refreshes).toBe(2)
  })

  it('keeps the session on a network failure', async () => {
    server.use(http.post('/api/auth/refresh', () => HttpResponse.error()))
    await expect(refreshSession()).rejects.toMatchObject({ status: 0, retryable: true })
    expect(goTo).not.toHaveBeenCalled()
  })
})
