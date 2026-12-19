import { beforeEach, describe, expect, it, vi } from 'vitest'
import { archiveProject, createProject, editProject, fetchProjects, restoreProject } from '@/features/project/api'
import { projectSchema } from '@/features/project/schemas'
import { apiRequest } from '@/shared/api/client'
import { SAMPLE_PROJECT } from '../../support/samples'

vi.mock('@/shared/api/client', () => ({ apiRequest: vi.fn() }))

beforeEach(() => {
  vi.mocked(apiRequest).mockReset().mockResolvedValue(SAMPLE_PROJECT)
})

describe('project API', () => {
  it('reads the list with the schema of a project', async () => {
    vi.mocked(apiRequest).mockResolvedValue([SAMPLE_PROJECT])
    await expect(fetchProjects('ws')).resolves.toEqual([SAMPLE_PROJECT])
    const [path, schema] = vi.mocked(apiRequest).mock.calls[0] ?? []
    expect(path).toBe('/api/workspaces/ws/projects')
    expect(schema?.safeParse([SAMPLE_PROJECT]).success).toBe(true)
    expect(schema?.safeParse([{ ...SAMPLE_PROJECT, key: 'no' }]).success).toBe(false)
  })

  it('sends each change to its own address', async () => {
    const project = { name: 'Website', key: 'WEB', description: '' }
    await createProject('ws', project)
    await editProject('ws', 'WEB', { name: 'Site', description: 'New' })
    await archiveProject('ws', 'WEB')
    await restoreProject('ws', 'WEB')
    expect(vi.mocked(apiRequest).mock.calls).toEqual([
      ['/api/workspaces/ws/projects', projectSchema, { method: 'POST', body: project }],
      ['/api/workspaces/ws/projects/WEB', projectSchema, { method: 'PATCH', body: { name: 'Site', description: 'New' } }],
      ['/api/workspaces/ws/projects/WEB/archive', projectSchema, { method: 'POST' }],
      ['/api/workspaces/ws/projects/WEB/restore', projectSchema, { method: 'POST' }],
    ])
  })
})
