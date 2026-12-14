import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  approveDeviceRequest,
  denyDeviceRequest,
  fetchDeviceRequest,
  fetchMe,
  signOut,
} from '@/features/auth/api'
import { SAMPLE_DEVICE_REQUEST, SAMPLE_ME } from '../../support/samples'
import { noContent, problem, server } from '../../support/server'

describe('fetchMe', () => {
  it('reads GET /api/me', async () => {
    server.use(http.get('/api/me', () => HttpResponse.json(SAMPLE_ME)))
    await expect(fetchMe()).resolves.toEqual(SAMPLE_ME)
  })

  it('fails with 401 when nobody is signed in', async () => {
    server.use(http.get('/api/me', () => problem(401, 'auth.unauthenticated')))
    await expect(fetchMe()).rejects.toMatchObject({ status: 401, code: 'auth.unauthenticated' })
  })
})

describe('signOut', () => {
  it('posts to /api/auth/logout with the CSRF header', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-logout; path=/'
    let header: string | null = null
    server.use(
      http.post('/api/auth/logout', ({ request }) => {
        header = request.headers.get('X-XSRF-TOKEN')
        return noContent()
      }),
    )
    await expect(signOut()).resolves.toBeUndefined()
    expect(header).toBe('csrf-logout')
  })

  it('takes a session that had already ended as signed out', async () => {
    server.use(http.post('/api/auth/logout', () => problem(401, 'auth.unauthenticated')))
    await expect(signOut()).resolves.toBeUndefined()
  })

  it('throws when the server is unavailable', async () => {
    server.use(http.post('/api/auth/logout', () => problem(503, 'auth.unavailable')))
    await expect(signOut()).rejects.toMatchObject({ status: 503 })
  })
})

describe('device requests', () => {
  it('reads a request by its code', async () => {
    server.use(
      http.get('/api/auth/device/:userCode', ({ params }) =>
        HttpResponse.json({ ...SAMPLE_DEVICE_REQUEST, userCode: params.userCode }),
      ),
    )
    await expect(fetchDeviceRequest('WDJB-MJHT')).resolves.toEqual(SAMPLE_DEVICE_REQUEST)
  })

  it('encodes the code in the path', async () => {
    let path = ''
    server.use(
      http.get('/api/auth/device/:userCode', ({ request }) => {
        path = new URL(request.url).pathname
        return problem(404, 'device.not_found')
      }),
    )
    await expect(fetchDeviceRequest('A/B')).rejects.toMatchObject({ status: 404, code: 'device.not_found' })
    expect(path).toBe('/api/auth/device/A%2FB')
  })

  it('approves with POST .../approve', async () => {
    let approved = ''
    server.use(
      http.post('/api/auth/device/:userCode/approve', ({ params }) => {
        approved = String(params.userCode)
        return noContent()
      }),
    )
    await approveDeviceRequest('WDJB-MJHT')
    expect(approved).toBe('WDJB-MJHT')
  })

  it('denies with POST .../deny', async () => {
    let denied = ''
    server.use(
      http.post('/api/auth/device/:userCode/deny', ({ params }) => {
        denied = String(params.userCode)
        return noContent()
      }),
    )
    await denyDeviceRequest('WDJB-MJHT')
    expect(denied).toBe('WDJB-MJHT')
  })

  it('throws 409 when the request was already answered', async () => {
    server.use(http.post('/api/auth/device/:userCode/approve', () => problem(409, 'device.not_pending')))
    await expect(approveDeviceRequest('WDJB-MJHT')).rejects.toMatchObject({ status: 409, code: 'device.not_pending' })
  })
})
