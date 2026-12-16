import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api/errors'
import { readCookie, send } from '@/shared/api/http'
import { server } from '../../support/server'

function clearCookies() {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim()
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
  }
}

afterEach(clearCookies)

describe('readCookie', () => {
  it('finds a cookie among others and decodes it', () => {
    document.cookie = 'theme=dark; path=/'
    document.cookie = 'XSRF-TOKEN=a%2Bb%3Dc; path=/'
    expect(readCookie('XSRF-TOKEN')).toBe('a+b=c')
    expect(readCookie('theme')).toBe('dark')
  })

  it('is null for a missing cookie', () => {
    expect(readCookie('XSRF-TOKEN')).toBeNull()
  })
})

describe('send', () => {
  it('sends a GET to the app origin without CSRF header and without body', async () => {
    document.cookie = 'XSRF-TOKEN=token-1; path=/'
    let seen: Request | undefined
    server.use(
      http.get('/api/me', ({ request }) => {
        seen = request
        return HttpResponse.json({ ok: true })
      }),
    )
    const response = await send('/api/me')
    expect(response.status).toBe(200)
    expect(seen?.url).toBe(window.location.origin + '/api/me')
    expect(seen?.headers.get('X-XSRF-TOKEN')).toBeNull()
    expect(seen?.headers.get('Content-Type')).toBeNull()
    expect(seen?.headers.get('Accept')).toContain('application/json')
    expect(seen?.credentials).toBe('same-origin')
  })

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)('adds the CSRF header from the cookie on %s', async (method) => {
    document.cookie = 'XSRF-TOKEN=token-2; path=/'
    let header: string | null = null
    server.use(
      http.all('/api/things', ({ request }) => {
        header = request.headers.get('X-XSRF-TOKEN')
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await send('/api/things', { method })
    expect(header).toBe('token-2')
  })

  it('sends a write without the header when there is no CSRF cookie', async () => {
    let header: string | null = 'unset'
    server.use(
      http.post('/api/things', ({ request }) => {
        header = request.headers.get('X-XSRF-TOKEN')
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await send('/api/things', { method: 'POST' })
    expect(header).toBeNull()
  })

  it('sends a body as JSON', async () => {
    let body: unknown
    let type: string | null = null
    server.use(
      http.post('/api/things', async ({ request }) => {
        type = request.headers.get('Content-Type')
        body = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await send('/api/things', { method: 'POST', body: { name: 'x' } })
    expect(type).toBe('application/json')
    expect(body).toEqual({ name: 'x' })
  })

  it('sends a form with a file as it is, with the CSRF header and no JSON type', async () => {
    document.cookie = 'XSRF-TOKEN=token-3; path=/'
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
    const form = new FormData()
    form.set('file', new File(['picture'], 'me.png', { type: 'image/png' }))
    await send('/api/me/avatar', { method: 'PUT', body: form })
    const init = fetchSpy.mock.calls[0]?.[1]
    fetchSpy.mockRestore()
    expect(init?.body).toBe(form)
    const headers = new Headers(init?.headers)
    expect(headers.get('Content-Type')).toBeNull()
    expect(headers.get('X-XSRF-TOKEN')).toBe('token-3')
  })

  it('returns failed responses as they are', async () => {
    server.use(http.get('/api/me', () => new HttpResponse(null, { status: 500 })))
    expect((await send('/api/me')).status).toBe(500)
  })

  it('turns a network failure into a retryable ApiError with status 0', async () => {
    server.use(http.get('/api/me', () => HttpResponse.error()))
    const error = await send('/api/me').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, code: 'network.unreachable', retryable: true })
  })
})
