import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Project } from '@/features/project'
import { ProjectPage } from '@/pages/projects/ProjectPage'
import { ApiError } from '@/shared/api/errors'
import { ARCHIVED_PROJECT, SAMPLE_PROJECT, SAMPLE_WORKSPACE } from '../../support/samples'

type Query = { data: Project[] | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: { query: Query; refetch: ReturnType<typeof vi.fn> } = {
    query: { data: undefined, isPending: true, isError: false, error: null },
    refetch: vi.fn(),
  }
  return holder
})

vi.mock('@/features/workspace', () => ({
  useCurrentWorkspace: () => SAMPLE_WORKSPACE,
  workspacePath: (key: string) => `/w/${key.toLowerCase()}`,
}))
vi.mock('@/features/issue', () => ({
  CreateIssueButton: () => <button>Create issue</button>,
  IssuesView: (props: { scope: unknown; readOnly?: boolean }) => <p data-testid="issues">{JSON.stringify(props)}</p>,
}))
vi.mock('@/features/project', () => ({ useProjects: () => ({ ...state.query, refetch: state.refetch }) }))

beforeEach(() => {
  state.query = { data: [SAMPLE_PROJECT, ARCHIVED_PROJECT], isPending: false, isError: false, error: null }
  state.refetch = vi.fn()
})

function renderAt(key: string) {
  render(
    <MemoryRouter initialEntries={[`/w/acme/projects/${key}`]}>
      <Routes>
        <Route path="/w/:key/projects/:projectKey" element={<ProjectPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProjectPage', () => {
  it.each(['web', 'WEB', 'Web'])('shows name, key and description of the project at %s', (key) => {
    renderAt(key)
    expect(screen.getByRole('heading', { level: 1, name: 'Website' })).toBeInTheDocument()
    expect(screen.getByText('WEB')).toBeInTheDocument()
    expect(screen.getByText('The public site.')).toBeInTheDocument()
    expect(screen.getByTestId('issues')).toHaveTextContent('{"scope":{"page":"project","projectKey":"WEB"},"readOnly":false}')
    expect(screen.getByRole('button', { name: 'Create issue' })).toBeInTheDocument()
    expect(screen.queryByText(/archived/)).not.toBeInTheDocument()
  })

  it('says that an archived project is read only', () => {
    renderAt('leg')
    expect(screen.getByRole('heading', { level: 1, name: 'Legacy Portal' })).toBeInTheDocument()
    expect(screen.getByText(/This project is archived/)).toBeInTheDocument()
    expect(screen.getByTestId('issues')).toHaveTextContent('"readOnly":true')
    expect(screen.queryByRole('button', { name: 'Create issue' })).not.toBeInTheDocument()
  })

  it('says when there is no such project, with the way back', () => {
    renderAt('nope')
    expect(screen.getByRole('heading', { level: 1, name: 'Project not found' })).toBeInTheDocument()
    expect(screen.getByText('NOPE')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All projects' })).toHaveAttribute('href', '/w/acme/projects')
  })

  it('does not say "not found" while the projects load', () => {
    state.query = { data: undefined, isPending: true, isError: false, error: null }
    renderAt('web')
    expect(screen.getByRole('status', { name: 'Loading the project' })).toBeInTheDocument()
    expect(screen.queryByText('Project not found')).not.toBeInTheDocument()
  })

  it('offers to try again when it cannot load', async () => {
    state.query = { data: undefined, isPending: false, isError: true, error: new ApiError({ status: 500 }) }
    renderAt('web')
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load this project.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
