import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IssuePage } from '@/pages/issues/IssuePage'
import { ApiError } from '@/shared/api/errors'
import { SAMPLE_CHOICES, SAMPLE_ISSUE, SAMPLE_WORKSPACE } from '../../support/samples'

type Details = { issue: { id: string; key: string } }

const state = vi.hoisted(() => {
  const holder: {
    issue: { data: Details | undefined; error: Error | null; isError: boolean }
    choices: { choices: object | undefined; error: Error | null }
    asked: string[]
    refetch: ReturnType<typeof vi.fn>
    retry: ReturnType<typeof vi.fn>
  } = {
    issue: { data: undefined, error: null, isError: false },
    choices: { choices: undefined, error: null },
    asked: [],
    refetch: vi.fn(),
    retry: vi.fn(),
  }
  return holder
})

vi.mock('@/features/workspace', () => ({
  useCurrentWorkspace: () => SAMPLE_WORKSPACE,
  workspacePath: (key: string) => `/w/${key.toLowerCase()}`,
}))
vi.mock('@/features/issue', () => ({
  useIssue: (workspaceId: string, key: string) => {
    state.asked = [workspaceId, key]
    return { ...state.issue, refetch: state.refetch }
  },
  useIssueChoices: () => ({ ...state.choices, retry: state.retry }),
  IssueDetail: ({ details }: { details: Details }) => <p>Details of {details.issue.key}</p>,
}))

const NOT_FOUND = new ApiError({ status: 404, code: 'issue.not_found', detail: 'Issue not found.' })

beforeEach(() => {
  state.issue = { data: { issue: SAMPLE_ISSUE }, error: null, isError: false }
  state.choices = { choices: SAMPLE_CHOICES, error: null }
  state.refetch = vi.fn()
  state.retry = vi.fn()
})

function renderAt(key: string) {
  render(
    <MemoryRouter initialEntries={[`/w/acme/issues/${key}`]}>
      <Routes>
        <Route path="/w/:key/issues/:issueKey" element={<IssuePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('IssuePage', () => {
  it.each(['WEB-12', 'web-12'])('shows the issue at %s', (key) => {
    renderAt(key)
    expect(screen.getByText('Details of WEB-12')).toBeInTheDocument()
    expect(state.asked).toEqual([SAMPLE_WORKSPACE.id, 'WEB-12'])
  })

  it.each([undefined, { issue: SAMPLE_ISSUE }])('says when there is no such issue, also when it was there before', (data) => {
    state.issue = { data, error: NOT_FOUND, isError: true }
    renderAt('web-99')
    expect(screen.getByRole('heading', { level: 1, name: 'Issue not found' })).toBeInTheDocument()
    expect(screen.getByText('WEB-99')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All issues' })).toHaveAttribute('href', '/w/acme/issues')
  })

  it.each([
    ['the issue', () => (state.issue = { data: undefined, error: null, isError: false })],
    ['the choices', () => (state.choices = { choices: undefined, error: null })],
  ])('shows that it loads while %s is not there', (_, missing) => {
    missing()
    renderAt('WEB-12')
    expect(screen.getByRole('status', { name: 'Loading the issue' })).toBeInTheDocument()
  })

  it('offers to try again when it cannot load', async () => {
    state.issue = { data: undefined, error: new ApiError({ status: 500 }), isError: true }
    renderAt('WEB-12')
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load this issue.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
    expect(state.retry).toHaveBeenCalledOnce()
  })

  it('keeps the issue when only fetching it again failed', () => {
    state.issue = { data: { issue: SAMPLE_ISSUE }, error: new ApiError({ status: 500 }), isError: true }
    renderAt('WEB-12')
    expect(screen.getByText('Details of WEB-12')).toBeInTheDocument()
  })
})
