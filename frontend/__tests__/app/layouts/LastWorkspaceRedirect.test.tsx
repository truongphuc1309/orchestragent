import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LastWorkspaceRedirect } from '@/app/layouts/LastWorkspaceRedirect'
import type { Workspace } from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { OTHER_WORKSPACE, SAMPLE_WORKSPACE } from '../../support/samples'
import { Where } from '../../support/where'

type Query = { data: Workspace[] | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: { query: Query; refetch: ReturnType<typeof vi.fn> } = {
    query: { data: undefined, isPending: true, isError: false, error: null },
    refetch: vi.fn(),
  }
  return holder
})

vi.mock('@/features/workspace', () => ({
  HOME_PAGE: 'my-issues',
  useWorkspaces: () => ({ ...state.query, refetch: state.refetch }),
  workspacePath: (key: string) => `/w/${key.toLowerCase()}`,
}))

beforeEach(() => {
  state.refetch = vi.fn()
})

function renderRedirect(page: 'my-issues' | 'machines' | undefined | 'settings/profile', query: Query) {
  state.query = query
  render(
    <MemoryRouter initialEntries={['/start']}>
      <LastWorkspaceRedirect page={page} />
      <Where />
    </MemoryRouter>,
  )
}

describe('LastWorkspaceRedirect', () => {
  it('waits for the workspaces', () => {
    renderRedirect(undefined, { data: undefined, isPending: true, isError: false, error: null })
    expect(screen.getByText('Loading')).toBeInTheDocument()
    expect(screen.getByTestId('where')).toHaveTextContent('/start')
  })

  it.each([
    [undefined, '/w/sn/my-issues'],
    ['my-issues', '/w/sn/my-issues'],
    ['machines', '/w/sn/machines'],
    ['settings/profile', '/w/sn/settings/profile'],
  ] as const)('opens %s of the workspace opened last (listed first)', (page, address) => {
    renderRedirect(page, { data: [{ ...OTHER_WORKSPACE }, { ...SAMPLE_WORKSPACE }], isPending: false, isError: false, error: null })
    expect(screen.getByTestId('where')).toHaveTextContent(address)
  })

  it('sends a person without a workspace to onboarding', () => {
    renderRedirect('machines', { data: [], isPending: false, isError: false, error: null })
    expect(screen.getByTestId('where')).toHaveTextContent('/onboarding')
  })

  it.each([
    [new ApiError({ status: 0 }), 'Orchestragent is temporarily unavailable. Try again in a moment.'],
    [new ApiError({ status: 500 }), 'Could not load your workspaces.'],
  ])('offers to try again when the workspaces cannot load', async (error, message) => {
    renderRedirect(undefined, { data: undefined, isPending: false, isError: true, error })
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
