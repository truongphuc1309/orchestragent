import { act, renderHook, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/features/issue/api'
import { NO_FILTERS, readFilters } from '@/features/issue/filters'
import {
  useCreateIssue,
  useDeleteIssue,
  useEditIssue,
  useIssue,
  useIssueChoices,
  useIssues,
  useStoredFilters,
} from '@/features/issue/hooks'
import type { NewIssue } from '@/features/issue/schemas'
import { ApiError } from '@/shared/api/errors'
import { createTestQueryClient, withQueryClient } from '../../support/query'
import { ARCHIVED_PROJECT, SAMPLE_ISSUE, SAMPLE_ME, SAMPLE_MEMBER, SAMPLE_PROJECT, SAMPLE_STATUSES } from '../../support/samples'

type FakeQuery = { data: unknown; isError: boolean; error: Error | null; refetch: () => void }

const state = vi.hoisted(() => {
  const queries: Record<'projects' | 'statuses' | 'members' | 'me', FakeQuery | null> = {
    projects: null,
    statuses: null,
    members: null,
    me: null,
  }
  return queries
})

vi.mock('@/features/issue/api')
vi.mock('@/features/auth', () => ({ useMe: () => state.me }))
vi.mock('@/features/project', () => ({
  projectsQueryKey: (id: string) => ['workspaces', id, 'projects'],
  useProjects: () => state.projects,
}))
vi.mock('@/features/status', async () => ({
  statusSchema: (await import('@/features/status/schemas')).statusSchema,
  statusesQueryKey: (id: string) => ['workspaces', id, 'statuses'],
  useStatuses: () => state.statuses,
}))
vi.mock('@/features/workspace', () => ({
  issuesQueryKey: (id: string) => ['workspaces', id, 'issues'],
  overviewQueryKey: (id: string) => ['workspaces', id, 'overview'],
  useMembers: () => state.members,
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }))

const loaded = (data: unknown): FakeQuery => ({ data, isError: false, error: null, refetch: vi.fn() })
const NEW: NewIssue = { project: 'WEB', title: 'One', description: '', statusId: 's1', priority: 'none', assigneeId: null }
const COUNTS = ['projects', 'statuses', 'overview'].map((what) => [{ queryKey: ['workspaces', 'ws', what] }])

function setup() {
  const client = createTestQueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  return { client, invalidate, wrapper: withQueryClient(client) }
}

beforeEach(() => {
  vi.resetAllMocks()
  state.projects = loaded([SAMPLE_PROJECT, ARCHIVED_PROJECT])
  state.statuses = loaded([...SAMPLE_STATUSES])
  state.members = loaded([SAMPLE_MEMBER])
  state.me = loaded(SAMPLE_ME)
})

describe('reading issues', () => {
  it('keeps the list before while other filters load', async () => {
    const first = { issues: [{ ...SAMPLE_ISSUE }], more: false }
    vi.mocked(api.fetchIssues).mockResolvedValueOnce(first).mockReturnValue(new Promise(() => {}))
    const { result, rerender } = renderHook(({ filters }) => useIssues('ws', { page: 'all' }, filters, true), {
      wrapper: setup().wrapper,
      initialProps: { filters: NO_FILTERS },
    })
    await waitFor(() => expect(result.current.data).toEqual(first))
    rerender({ filters: { ...NO_FILTERS, projects: ['WEB'] } })
    expect(result.current.data).toEqual(first)
    expect(result.current.isPlaceholderData).toBe(true)
    expect(api.fetchIssues).toHaveBeenLastCalledWith('ws', { page: 'all' }, { ...NO_FILTERS, projects: ['WEB'] })
  })

  it('waits until it is enabled', () => {
    renderHook(() => useIssues('ws', { page: 'all' }, NO_FILTERS, false), { wrapper: setup().wrapper })
    expect(api.fetchIssues).not.toHaveBeenCalled()
  })

  it('reads one issue', async () => {
    const details = { issue: { ...SAMPLE_ISSUE }, description: 'Text', events: [] }
    vi.mocked(api.fetchIssue).mockResolvedValue(details)
    const { result } = renderHook(() => useIssue('ws', 'WEB-12'), { wrapper: setup().wrapper })
    await waitFor(() => expect(result.current.data).toEqual(details))
    expect(api.fetchIssue).toHaveBeenCalledWith('ws', 'WEB-12')
  })
})

describe('changing issues', () => {
  it('creates one, then fetches the issues and every count again', async () => {
    const { invalidate, wrapper } = setup()
    vi.mocked(api.createIssue).mockResolvedValue({ ...SAMPLE_ISSUE })
    const { result } = renderHook(() => useCreateIssue('ws'), { wrapper })
    await act(() => result.current.mutateAsync(NEW))
    expect(api.createIssue).toHaveBeenCalledWith('ws', NEW)
    expect(invalidate.mock.calls).toEqual([[{ queryKey: ['workspaces', 'ws', 'issues'] }], ...COUNTS])
  })

  it('changes one and answers that it was saved', async () => {
    const { invalidate, wrapper } = setup()
    vi.mocked(api.editIssue).mockResolvedValue({ ...SAMPLE_ISSUE })
    const { result } = renderHook(() => useEditIssue('ws', 'WEB-12'), { wrapper })
    await act(async () => expect(await result.current.change({ priority: 'low' })).toBe(true))
    expect(api.editIssue).toHaveBeenCalledWith('ws', 'WEB-12', { priority: 'low' })
    expect(invalidate.mock.calls).toEqual([[{ queryKey: ['workspaces', 'ws', 'issues'] }], ...COUNTS])
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('says why a change was refused and fetches nothing', async () => {
    const { invalidate, wrapper } = setup()
    const refused = new ApiError({ status: 409, code: 'project.archived', detail: 'The project is archived.' })
    vi.mocked(api.editIssue).mockRejectedValue(refused)
    const { result } = renderHook(() => useEditIssue('ws', 'WEB-12'), { wrapper })
    await act(async () => expect(await result.current.change({ title: 'New' })).toBe(false))
    expect(toast.error).toHaveBeenCalledWith('The project is archived.')
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('deletes one without asking the server for it again', async () => {
    const { invalidate, wrapper } = setup()
    vi.mocked(api.deleteIssue).mockResolvedValue(undefined)
    const { result } = renderHook(() => useDeleteIssue('ws'), { wrapper })
    await act(() => result.current.mutateAsync('WEB-12'))
    expect(api.deleteIssue).toHaveBeenCalledWith('ws', 'WEB-12')
    expect(invalidate.mock.calls).toEqual([
      [{ queryKey: ['workspaces', 'ws', 'issues', 'detail', 'WEB-12'], refetchType: 'none' }],
      [{ queryKey: ['workspaces', 'ws', 'issues', 'list'] }],
      ...COUNTS,
    ])
  })
})

describe('useStoredFilters', () => {
  it('remembers the choice in this browser', () => {
    const { result } = renderHook(() => useStoredFilters('k'))
    expect(result.current[0]).toEqual(NO_FILTERS)
    const chosen = { ...NO_FILTERS, priorities: ['low' as const] }
    act(() => result.current[1](chosen))
    expect(result.current[0]).toEqual(chosen)
    expect(readFilters('k')).toEqual(chosen)
  })
})

describe('useIssueChoices', () => {
  it('offers active projects, statuses and members, and knows who is signed in', () => {
    const { result } = renderHook(() => useIssueChoices('ws'))
    expect(result.current.choices).toEqual({
      projects: [SAMPLE_PROJECT],
      statuses: SAMPLE_STATUSES,
      members: [SAMPLE_MEMBER],
      meId: SAMPLE_ME.id,
    })
    expect(result.current.error).toBeNull()
  })

  it('has none until all of them are there', () => {
    state.members = loaded(undefined)
    const { result } = renderHook(() => useIssueChoices('ws'))
    expect(result.current).toMatchObject({ choices: undefined, error: null })
  })

  it('tells what could not be loaded and loads only that again', () => {
    const error = new ApiError({ status: 500 })
    state.statuses = { data: undefined, isError: true, error, refetch: vi.fn() }
    const { result } = renderHook(() => useIssueChoices('ws'))
    expect(result.current).toMatchObject({ choices: undefined, error })
    result.current.retry()
    expect(state.statuses.refetch).toHaveBeenCalledOnce()
    expect(state.projects?.refetch).not.toHaveBeenCalled()
  })
})
