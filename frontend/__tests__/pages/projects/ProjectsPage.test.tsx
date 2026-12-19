import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Project } from '@/features/project'
import type { Role, Workspace } from '@/features/workspace'
import { ProjectsPage } from '@/pages/projects/ProjectsPage'
import { ApiError } from '@/shared/api/errors'
import { ARCHIVED_PROJECT, SAMPLE_PROJECT, SAMPLE_WORKSPACE } from '../../support/samples'

type Query = { data: Project[] | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: { workspace: Workspace | null; query: Query; refetch: ReturnType<typeof vi.fn> } = {
    workspace: null,
    query: { data: undefined, isPending: true, isError: false, error: null },
    refetch: vi.fn(),
  }
  return holder
})

vi.mock('@/features/workspace', () => ({ useCurrentWorkspace: () => state.workspace }))
vi.mock('@/features/project', () => ({
  canManageProjects: (role: Role) => role !== 'member',
  useProjects: () => ({ ...state.query, isSuccess: state.query.data !== undefined, refetch: state.refetch }),
  ProjectsTable: ({ projects }: { projects: Project[] }) => <p>Table of {projects.length}</p>,
  ProjectFormDialog: ({ onClose }: { onClose: () => void }) => <button onClick={onClose}>Close the form</button>,
}))

beforeEach(() => {
  state.workspace = { ...SAMPLE_WORKSPACE }
  state.query = { data: [SAMPLE_PROJECT, ARCHIVED_PROJECT], isPending: false, isError: false, error: null }
  state.refetch = vi.fn()
})

const newProject = () => screen.queryByRole('button', { name: 'New project' })

describe('ProjectsPage', () => {
  it('shows the projects and opens the form', async () => {
    render(<ProjectsPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
    expect(screen.getByText('Table of 2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'New project' }))
    await userEvent.click(screen.getByText('Close the form'))
    expect(screen.queryByText('Close the form')).not.toBeInTheDocument()
  })

  it('offers a member no new project', () => {
    state.workspace = { ...SAMPLE_WORKSPACE, role: 'member' }
    render(<ProjectsPage />)
    expect(screen.getByText('Table of 2')).toBeInTheDocument()
    expect(newProject()).not.toBeInTheDocument()
  })

  it.each([
    ['owner', 'Every issue belongs to a project. Create the first one with "New project".', true],
    ['member', 'Every issue belongs to a project. An owner or admin of the workspace creates them.', false],
  ] as const)('without projects, tells the %s what to do', (role, text, offered) => {
    state.workspace = { ...SAMPLE_WORKSPACE, role }
    state.query.data = []
    render(<ProjectsPage />)
    expect(screen.getByText('No projects yet')).toBeInTheDocument()
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(newProject() !== null).toBe(offered)
  })

  it('shows that the projects load', () => {
    state.query = { data: undefined, isPending: true, isError: false, error: null }
    render(<ProjectsPage />)
    expect(screen.getByRole('status', { name: 'Loading the projects' })).toBeInTheDocument()
  })

  it('offers to try again when the projects cannot load', async () => {
    state.query = { data: undefined, isPending: false, isError: true, error: new ApiError({ status: 500 }) }
    render(<ProjectsPage />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the projects.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
