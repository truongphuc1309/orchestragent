import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createStatus, deleteStatus, editStatus, fetchStatuses, moveStatus } from '@/features/status/api'
import { statusSchema } from '@/features/status/schemas'
import { apiRequest, apiSend } from '@/shared/api/client'
import { SAMPLE_STATUSES } from '../../support/samples'

vi.mock('@/shared/api/client', () => ({ apiRequest: vi.fn(), apiSend: vi.fn() }))

beforeEach(() => {
  vi.mocked(apiRequest).mockReset()
  vi.mocked(apiSend).mockReset()
})

describe('status API', () => {
  it('reads the list, and the list a move answers, with the schema of a status', async () => {
    vi.mocked(apiRequest).mockResolvedValue([...SAMPLE_STATUSES])
    await expect(fetchStatuses('ws')).resolves.toEqual(SAMPLE_STATUSES)
    await moveStatus('ws', 's1', 'up')
    const [list, move] = vi.mocked(apiRequest).mock.calls
    expect(list?.[0]).toBe('/api/workspaces/ws/statuses')
    expect([move?.[0], move?.[2]]).toEqual(['/api/workspaces/ws/statuses/s1/move', { method: 'POST', body: { direction: 'up' } }])
    for (const call of [list, move]) {
      expect(call?.[1].safeParse(SAMPLE_STATUSES).success).toBe(true)
      expect(call?.[1].safeParse([{ id: 'x' }]).success).toBe(false)
    }
  })

  it('sends each change to its own address', async () => {
    const values = { name: 'Code review', color: 'purple', category: 'in_progress' } as const
    await createStatus('ws', values)
    await editStatus('ws', 's1', values)
    await deleteStatus('ws', 's1')
    await deleteStatus('ws', 's1', 's2')
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ['/api/workspaces/ws/statuses', statusSchema, { method: 'POST', body: values }],
      ['/api/workspaces/ws/statuses/s1', statusSchema, { method: 'PATCH', body: values }],
    ])
    expect(vi.mocked(apiSend).mock.calls).toEqual([
      ['/api/workspaces/ws/statuses/s1', { method: 'DELETE' }],
      ['/api/workspaces/ws/statuses/s1?moveIssuesTo=s2', { method: 'DELETE' }],
    ])
  })
})
