import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkspaceOverview } from '@/features/workspace/components/WorkspaceOverview'
import type { Overview, Workspace } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { SAMPLE_OVERVIEW, SAMPLE_WORKSPACE } from '../../../support/samples'

type Query = { data: Overview | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: { query: Query; refetch: ReturnType<typeof vi.fn> } = {
    query: { data: undefined, isPending: true, isError: false, error: null },
    refetch: vi.fn(),
  }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({ useOverview: () => ({ ...state.query, refetch: state.refetch }) }))
vi.mock('@/shared/components/UserAvatar', () => ({ UserAvatar: () => null }))
vi.mock('@/shared/lib/time', () => ({ formatDate: () => 'Nov 3, 2026' }))

const ACME: Workspace = { ...SAMPLE_WORKSPACE }

beforeEach(() => {
  state.query = { data: { ...SAMPLE_OVERVIEW }, isPending: false, isError: false, error: null }
  state.refetch = vi.fn()
})

function tiles() {
  return screen.getAllByRole('term').slice(0, 5).map((term) => term.parentElement?.textContent)
}

describe('WorkspaceOverview', () => {
  it('counts members, projects, open issues, agents and machines online', () => {
    render(<WorkspaceOverview workspace={ACME} />)
    expect(tiles()).toEqual([
      'Members31 invitation pending',
      'Projects0None yet',
      'Open issues0None yet',
      'Agents0None yet',
      'Machines00 online',
    ])
  })

  it('counts several invitations and filled areas', () => {
    state.query.data = { ...SAMPLE_OVERVIEW, pendingInvitations: 2, projects: 4, archivedProjects: 1, openIssues: 7, agents: 1 }
    render(<WorkspaceOverview workspace={ACME} />)
    expect(tiles().slice(0, 4)).toEqual([
      'Members32 invitations pending',
      'Projects41 archived',
      'Open issues7Not done yet',
      'Agents1Ready to work',
    ])
  })

  it('says when no project is archived', () => {
    state.query.data = { ...SAMPLE_OVERVIEW, projects: 4 }
    render(<WorkspaceOverview workspace={ACME} />)
    expect(tiles()[1]).toBe('Projects4None archived')
  })

  it('lists the details: owner, created, key and address', () => {
    render(<WorkspaceOverview workspace={ACME} />)
    const details = within(screen.getByRole('region', { name: 'Details' }))
    expect(details.getByText('Owner').nextElementSibling).toHaveTextContent('Ana Silva')
    expect(details.getByText('Created').nextElementSibling).toHaveTextContent('Nov 3, 2026')
    expect(details.getByText('Workspace key').nextElementSibling).toHaveTextContent('ACME')
    expect(details.getByText('Address').nextElementSibling).toHaveTextContent(`${window.location.host}/w/acme`)
  })

  it('says Owners when there are several', () => {
    state.query.data = {
      ...SAMPLE_OVERVIEW,
      owners: [...SAMPLE_OVERVIEW.owners, { id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6b02', displayName: 'Lena Kowalski', avatarUrl: null }],
    }
    render(<WorkspaceOverview workspace={ACME} />)
    expect(screen.getByText('Owners').nextElementSibling).toHaveTextContent('Ana SilvaLena Kowalski')
  })

  it('offers to try again when the counts cannot load', async () => {
    state.query = { data: undefined, isPending: false, isError: true, error: new ApiError({ status: 500 }) }
    render(<WorkspaceOverview workspace={ACME} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the overview.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
