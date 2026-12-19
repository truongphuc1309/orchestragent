import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Status } from '@/features/status'
import type { Role, Workspace } from '@/features/workspace'
import { StatusesPage } from '@/pages/settings/StatusesPage'
import { ApiError } from '@/shared/api/errors'
import { SAMPLE_STATUSES, SAMPLE_WORKSPACE } from '../../support/samples'

type Query = { data: Status[] | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: { workspace: Workspace | null; query: Query; refetch: ReturnType<typeof vi.fn> } = {
    workspace: null,
    query: { data: undefined, isPending: true, isError: false, error: null },
    refetch: vi.fn(),
  }
  return holder
})

vi.mock('@/features/workspace', () => ({ useCurrentWorkspace: () => state.workspace }))
vi.mock('@/features/status', () => ({
  canManageStatuses: (role: Role) => role !== 'member',
  useStatuses: () => ({ ...state.query, refetch: state.refetch }),
  StatusSettings: ({ statuses }: { statuses: Status[] }) => <p>Settings of {statuses.length}</p>,
}))

const NOTE = 'Only owners and admins can add, edit, move and delete statuses.'

beforeEach(() => {
  state.workspace = { ...SAMPLE_WORKSPACE }
  state.query = { data: [...SAMPLE_STATUSES], isPending: false, isError: false, error: null }
  state.refetch = vi.fn()
})

describe('StatusesPage', () => {
  it('explains the categories and shows the statuses', () => {
    render(<StatusesPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Statuses' })).toBeInTheDocument()
    expect(screen.getByText(/Categories decide what a status means/)).toHaveTextContent(
      'To do is not started, In progress is being worked on (agents run here), and Done is finished (agents stop).',
    )
    expect(screen.getByText('Settings of 3')).toBeInTheDocument()
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument()
  })

  it('tells a member who can change them', () => {
    state.workspace = { ...SAMPLE_WORKSPACE, role: 'member' }
    render(<StatusesPage />)
    expect(screen.getByText(NOTE)).toBeInTheDocument()
  })

  it('shows that the statuses load', () => {
    state.query = { data: undefined, isPending: true, isError: false, error: null }
    render(<StatusesPage />)
    expect(screen.getByRole('status', { name: 'Loading the statuses' })).toBeInTheDocument()
  })

  it('offers to try again when they cannot load', async () => {
    state.query = { data: undefined, isPending: false, isError: true, error: new ApiError({ status: 500 }) }
    render(<StatusesPage />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the statuses.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
