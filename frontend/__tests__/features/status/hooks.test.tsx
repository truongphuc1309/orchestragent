import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/features/status/api'
import {
  statusesQueryKey,
  useCreateStatus,
  useDeleteStatus,
  useEditStatus,
  useMoveStatus,
  useStatuses,
} from '@/features/status/hooks'
import type { Status } from '@/features/status/schemas'
import { createTestQueryClient, withQueryClient } from '../../support/query'
import { SAMPLE_STATUSES } from '../../support/samples'

vi.mock('@/features/workspace', () => ({
  issuesQueryKey: (id: string) => ['workspaces', id, 'issues'],
  overviewQueryKey: (id: string) => ['workspaces', id, 'overview'],
}))
vi.mock('@/features/status/api', () => ({
  createStatus: vi.fn(),
  deleteStatus: vi.fn(),
  editStatus: vi.fn(),
  fetchStatuses: vi.fn(),
  moveStatus: vi.fn(),
}))

const [TODO, PROGRESS, DONE] = SAMPLE_STATUSES
const VALUES = { name: 'Review', color: 'purple', category: 'in_progress' } as const

beforeEach(() => {
  vi.resetAllMocks()
})

function setup() {
  const client = createTestQueryClient()
  return { client, invalidate: vi.spyOn(client, 'invalidateQueries'), wrapper: withQueryClient(client) }
}

describe('status hooks', () => {
  it('read the statuses of the workspace under its key', async () => {
    vi.mocked(api.fetchStatuses).mockResolvedValue([...SAMPLE_STATUSES])
    const { result } = renderHook(() => useStatuses('ws'), { wrapper: setup().wrapper })
    await waitFor(() => expect(result.current.data).toEqual(SAMPLE_STATUSES))
    expect(api.fetchStatuses).toHaveBeenCalledWith('ws')
    expect(statusesQueryKey('ws')).toEqual(['workspaces', 'ws', 'statuses'])
  })

  it('add, edit and delete, then fetch the statuses, the issues and the overview again', async () => {
    const { invalidate, wrapper } = setup()
    vi.mocked(api.createStatus).mockResolvedValue({ ...PROGRESS })
    vi.mocked(api.editStatus).mockResolvedValue({ ...PROGRESS })
    vi.mocked(api.deleteStatus).mockResolvedValue(undefined)
    const { result } = renderHook(
      () => ({ create: useCreateStatus('ws'), edit: useEditStatus('ws', 's1'), remove: useDeleteStatus('ws') }),
      { wrapper },
    )
    await act(() => result.current.create.mutateAsync(VALUES))
    await act(() => result.current.edit.mutateAsync(VALUES))
    await act(() => result.current.remove.mutateAsync({ id: 's1', moveIssuesTo: 's2' }))
    expect(api.createStatus).toHaveBeenCalledWith('ws', VALUES)
    expect(api.editStatus).toHaveBeenCalledWith('ws', 's1', VALUES)
    expect(api.deleteStatus).toHaveBeenCalledWith('ws', 's1', 's2')
    const refreshed = ['statuses', 'issues', 'overview'].map((what) => [{ queryKey: ['workspaces', 'ws', what] }])
    expect(invalidate.mock.calls).toEqual([...refreshed, ...refreshed, ...refreshed])
  })

  it('move a status and show the order the server answered', async () => {
    const { client, wrapper } = setup()
    const order: Status[] = [{ ...TODO }, { ...DONE }, { ...PROGRESS }]
    vi.mocked(api.moveStatus).mockResolvedValue(order)
    const { result } = renderHook(() => useMoveStatus('ws'), { wrapper })
    await act(() => result.current.mutateAsync({ id: 's1', direction: 'down' }))
    expect(api.moveStatus).toHaveBeenCalledWith('ws', 's1', 'down')
    expect(client.getQueryData(statusesQueryKey('ws'))).toEqual(order)
  })

  it('send moves one after the other, so that an older answer cannot win', async () => {
    const { wrapper } = setup()
    let answerFirst: (statuses: Status[]) => void = () => {}
    vi.mocked(api.moveStatus)
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValue([])
    const { result } = renderHook(() => useMoveStatus('ws'), { wrapper })
    act(() => {
      result.current.mutate({ id: 's1', direction: 'down' })
      result.current.mutate({ id: 's1', direction: 'down' })
    })
    await waitFor(() => expect(api.moveStatus).toHaveBeenCalledTimes(1))
    await act(async () => answerFirst([]))
    await waitFor(() => expect(api.moveStatus).toHaveBeenCalledTimes(2))
  })
})
