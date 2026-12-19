import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createIssue, deleteIssue, editIssue, fetchIssue, fetchIssues } from '@/features/issue/api'
import { NO_FILTERS } from '@/features/issue/filters'
import { issueDetailsSchema, issueListSchema, issueSchema, type NewIssue } from '@/features/issue/schemas'
import { apiRequest, apiSend } from '@/shared/api/client'

vi.mock('@/shared/api/client', () => ({ apiRequest: vi.fn(), apiSend: vi.fn() }))

beforeEach(() => {
  vi.mocked(apiRequest).mockReset()
  vi.mocked(apiSend).mockReset()
})

const NEW: NewIssue = { project: 'WEB', title: 'One', description: '', statusId: 's1', priority: 'none', assigneeId: null }

describe('issue api', () => {
  it('reads lists and one issue, each with its schema', async () => {
    await fetchIssues('ws', { page: 'mine' }, { ...NO_FILTERS, projects: ['WEB'] })
    await fetchIssue('ws', 'WEB-1')
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ['/api/workspaces/ws/issues?mine=true&project=WEB', issueListSchema],
      ['/api/workspaces/ws/issues/WEB-1', issueDetailsSchema],
    ])
  })

  it('creates, changes and deletes', async () => {
    await createIssue('ws', NEW)
    await editIssue('ws', 'WEB-1', { assigneeId: null })
    await deleteIssue('ws', 'WEB-1')
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ['/api/workspaces/ws/issues', issueSchema, { method: 'POST', body: NEW }],
      ['/api/workspaces/ws/issues/WEB-1', issueSchema, { method: 'PATCH', body: { assigneeId: null } }],
    ])
    expect(vi.mocked(apiSend).mock.calls).toEqual([['/api/workspaces/ws/issues/WEB-1', { method: 'DELETE' }]])
  })

  it('escapes what comes from the address bar', async () => {
    await fetchIssue('ws', 'A/../B')
    expect(vi.mocked(apiRequest).mock.calls[0]?.[0]).toBe('/api/workspaces/ws/issues/A%2F..%2FB')
  })
})
