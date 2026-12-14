import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { disconnectMachine, fetchMachines } from '@/features/computer/api'
import { OTHER_MACHINE, SAMPLE_MACHINE } from '../../support/samples'
import { noContent, problem, server } from '../../support/server'

describe('fetchMachines', () => {
  it('reads GET /api/me/machines', async () => {
    server.use(http.get('/api/me/machines', () => HttpResponse.json([SAMPLE_MACHINE, OTHER_MACHINE])))
    await expect(fetchMachines()).resolves.toEqual([SAMPLE_MACHINE, OTHER_MACHINE])
  })

  it('refuses an answer of the wrong shape', async () => {
    server.use(http.get('/api/me/machines', () => HttpResponse.json({ machines: [] })))
    await expect(fetchMachines()).rejects.toThrow()
  })
})

describe('disconnectMachine', () => {
  it('sends DELETE /api/me/machines/{id} with the CSRF header', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-delete; path=/'
    let seen: { id: string; header: string | null } | undefined
    server.use(
      http.delete('/api/me/machines/:id', ({ params, request }) => {
        seen = { id: String(params.id), header: request.headers.get('X-XSRF-TOKEN') }
        return noContent()
      }),
    )
    await disconnectMachine(SAMPLE_MACHINE.id)
    expect(seen).toEqual({ id: SAMPLE_MACHINE.id, header: 'csrf-delete' })
  })

  it('takes a computer that is already gone (404) as disconnected', async () => {
    server.use(http.delete('/api/me/machines/:id', () => problem(404, 'machine.not_found')))
    await expect(disconnectMachine(SAMPLE_MACHINE.id)).resolves.toBeUndefined()
  })

  it('throws other failures', async () => {
    server.use(http.delete('/api/me/machines/:id', () => problem(503, 'auth.unavailable')))
    await expect(disconnectMachine(SAMPLE_MACHINE.id)).rejects.toMatchObject({ status: 503 })
  })
})
