import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/features/project/api'
import {
  projectsQueryKey,
  useArchiveProject,
  useCreateProject,
  useEditProject,
  useProjects,
  useRestoreProject,
} from '@/features/project/hooks'
import { createTestQueryClient, withQueryClient } from '../../support/query'
import { SAMPLE_PROJECT } from '../../support/samples'

vi.mock('@/features/workspace', () => ({
  issuesQueryKey: (id: string) => ['workspaces', id, 'issues'],
  overviewQueryKey: (id: string) => ['workspaces', id, 'overview'],
}))
vi.mock('@/features/project/api', () => ({
  archiveProject: vi.fn(),
  createProject: vi.fn(),
  editProject: vi.fn(),
  fetchProjects: vi.fn(),
  restoreProject: vi.fn(),
}))

beforeEach(() => {
  vi.resetAllMocks()
})

function setup() {
  const client = createTestQueryClient()
  return { invalidate: vi.spyOn(client, 'invalidateQueries'), wrapper: withQueryClient(client) }
}

describe('project hooks', () => {
  it('read the projects of the workspace under its key', async () => {
    vi.mocked(api.fetchProjects).mockResolvedValue([SAMPLE_PROJECT])
    const { result } = renderHook(() => useProjects('ws'), { wrapper: setup().wrapper })
    await waitFor(() => expect(result.current.data).toEqual([SAMPLE_PROJECT]))
    expect(api.fetchProjects).toHaveBeenCalledWith('ws')
    expect(projectsQueryKey('ws')).toEqual(['workspaces', 'ws', 'projects'])
  })

  it('send each change, then fetch the projects, the overview and the issues again', async () => {
    const { invalidate, wrapper } = setup()
    for (const call of [api.createProject, api.editProject, api.archiveProject, api.restoreProject])
      vi.mocked(call).mockResolvedValue(SAMPLE_PROJECT)
    const { result } = renderHook(
      () => ({
        create: useCreateProject('ws'),
        edit: useEditProject('ws', 'WEB'),
        archive: useArchiveProject('ws'),
        restore: useRestoreProject('ws'),
      }),
      { wrapper },
    )
    const refreshed = ['projects', 'overview', 'issues'].map((what) => [{ queryKey: ['workspaces', 'ws', what] }])
    const project = { name: 'Website', key: 'WEB', description: '' }
    const changes = { name: 'Site', description: '' }

    const sends: [() => Promise<unknown>, (...args: never[]) => unknown, unknown[]][] = [
      [() => result.current.create.mutateAsync(project), api.createProject, ['ws', project]],
      [() => result.current.edit.mutateAsync(changes), api.editProject, ['ws', 'WEB', changes]],
      [() => result.current.archive.mutateAsync('WEB'), api.archiveProject, ['ws', 'WEB']],
      [() => result.current.restore.mutateAsync('WEB'), api.restoreProject, ['ws', 'WEB']],
    ]
    for (const [send, call, args] of sends) {
      invalidate.mockClear()
      await act(send)
      expect(call).toHaveBeenCalledWith(...args)
      expect(invalidate.mock.calls).toEqual(refreshed)
    }
  })

  it('fetch nothing again when the change was refused', async () => {
    const { invalidate, wrapper } = setup()
    vi.mocked(api.archiveProject).mockRejectedValue(new Error('refused'))
    const { result } = renderHook(() => useArchiveProject('ws'), { wrapper })
    await act(() => result.current.mutateAsync('WEB').catch(() => undefined))
    expect(invalidate).not.toHaveBeenCalled()
  })
})
