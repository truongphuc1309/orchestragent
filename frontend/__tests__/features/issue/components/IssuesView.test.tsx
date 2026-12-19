import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IssuesView } from '@/features/issue/components/IssuesView'
import { NO_FILTERS, type IssueFilterValues, type IssueScope } from '@/features/issue/filters'
import type { IssueChoices } from '@/features/issue/hooks'
import type { IssueList } from '@/features/issue/schemas'
import { ApiError } from '@/shared/api/errors'
import { SAMPLE_CHOICES, SAMPLE_ISSUE, SAMPLE_ME, SAMPLE_STATUSES, SAMPLE_WORKSPACE } from '../../../support/samples'

type List = { data: IssueList | undefined; error: Error | null; isError: boolean; isPlaceholderData: boolean }
type Choices = { choices: IssueChoices | undefined; error: Error | null }

const state = vi.hoisted(() => {
  const holder: {
    me: { id: string } | undefined
    list: List
    choices: Choices
    asked: unknown[][]
    stored: IssueFilterValues | null
    storageKey: string
    setFilters: ReturnType<typeof vi.fn>
    refetch: ReturnType<typeof vi.fn>
    retry: ReturnType<typeof vi.fn>
  } = {
    me: undefined,
    list: { data: undefined, error: null, isError: false, isPlaceholderData: false },
    choices: { choices: undefined, error: null },
    asked: [],
    stored: null,
    storageKey: '',
    setFilters: vi.fn(),
    refetch: vi.fn(),
    retry: vi.fn(),
  }
  return holder
})

vi.mock('@/features/auth', () => ({ useMe: () => ({ data: state.me }) }))
vi.mock('@/features/workspace', () => ({
  useCurrentWorkspace: () => SAMPLE_WORKSPACE,
  workspacePath: (key: string) => `/w/${key.toLowerCase()}`,
}))
vi.mock('@/features/issue/hooks', () => ({
  useIssueChoices: () => ({ ...state.choices, retry: state.retry }),
  useIssues: (...args: unknown[]) => {
    state.asked.push(args)
    return { ...state.list, refetch: state.refetch }
  },
  useStoredFilters: (key: string) => {
    state.storageKey = key
    return [state.stored, state.setFilters]
  },
}))
vi.mock('@/features/issue/components/CreateIssueButton', () => ({ CreateIssueButton: () => <button>Create issue</button> }))
vi.mock('@/features/issue/components/IssueFilters', () => ({
  IssueFilters: ({ filters, showProject }: { filters: IssueFilterValues; showProject: boolean }) => (
    <p data-testid="filters">{JSON.stringify({ filters, showProject })}</p>
  ),
}))
vi.mock('@/features/issue/components/IssueTable', () => ({
  IssueTable: ({ caption, issues, base, showProject }: { caption: string; issues: unknown[]; base: string; showProject: boolean }) => (
    <p data-testid="table">{[caption, issues.length, base, showProject].join(', ')}</p>
  ),
}))

const FILTERED: IssueFilterValues = { ...NO_FILTERS, projects: ['WEB'], statuses: [SAMPLE_STATUSES[0].id] }
const loaded = (count: number, more = false): List => ({
  data: { issues: Array.from({ length: count }, () => ({ ...SAMPLE_ISSUE })), more },
  error: null,
  isError: false,
  isPlaceholderData: false,
})

beforeEach(() => {
  state.me = SAMPLE_ME
  state.list = loaded(2)
  state.choices = { choices: SAMPLE_CHOICES, error: null }
  state.asked = []
  state.stored = NO_FILTERS
  state.setFilters = vi.fn()
  state.refetch = vi.fn()
  state.retry = vi.fn()
})

function renderView(scope: IssueScope = { page: 'all' }, readOnly?: boolean) {
  render(
    <MemoryRouter>
      <IssuesView scope={scope} readOnly={readOnly} />
    </MemoryRouter>,
  )
}

describe('IssuesView', () => {
  it.each([
    [{ page: 'mine' }, 'My issues, 2, /w/acme, true', 'mine'],
    [{ page: 'all' }, 'All issues, 2, /w/acme, true', 'all'],
    [{ page: 'project', projectKey: 'WEB' }, 'Issues of this project, 2, /w/acme, false', 'project.WEB'],
  ] as const)('shows the issues of %j with its own filters', (scope, table, page) => {
    renderView(scope)
    expect(screen.getByTestId('table')).toHaveTextContent(table)
    expect(state.asked.at(-1)).toEqual([SAMPLE_WORKSPACE.id, scope, NO_FILTERS, true])
    expect(state.storageKey).toBe(`oa.issues.filters.${SAMPLE_ME.id}.${SAMPLE_WORKSPACE.id}.${page}`)
  })

  it.each([
    ['who is signed in', () => (state.me = undefined)],
    ['the choices', () => (state.choices = { choices: undefined, error: null })],
    ['the issues', () => (state.list = { ...loaded(0), data: undefined })],
  ])('shows that it loads while %s is not known', (_, missing) => {
    missing()
    renderView()
    expect(screen.getByRole('status', { name: 'Loading the issues' })).toBeInTheDocument()
    expect(screen.queryByTestId('table')).not.toBeInTheDocument()
  })

  it('loads the issues beside the choices, but checks a remembered filter first', () => {
    state.choices = { choices: undefined, error: null }
    renderView()
    expect(state.asked.at(-1)?.[3]).toBe(true)
    state.stored = FILTERED
    renderView()
    expect(state.asked.at(-1)?.[3]).toBe(false)
  })

  it('leaves out what was deleted since the filter was chosen', () => {
    state.stored = { ...FILTERED, statuses: ['gone'] }
    renderView()
    expect(state.asked.at(-1)?.[2]).toEqual({ ...NO_FILTERS, projects: ['WEB'] })
  })

  it('says that it shows only the first 500', () => {
    state.list = loaded(1, true)
    renderView()
    expect(screen.getByText('Showing the 500 most recently updated issues. Use filters to see others.')).toBeInTheDocument()
  })

  it('offers to clear the filters when nothing matches', async () => {
    state.stored = FILTERED
    state.list = loaded(0)
    renderView()
    expect(screen.getByText('No issue matches the filters.')).toBeInTheDocument()
    expect(screen.getByTestId('filters')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(state.setFilters).toHaveBeenCalledExactlyOnceWith(NO_FILTERS)
  })

  it('explains an empty My Issues and leads to All issues', () => {
    state.list = loaded(0)
    renderView({ page: 'mine' })
    expect(screen.getByText('None of the issues are yours yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All issues' })).toHaveAttribute('href', '/w/acme/issues')
    expect(screen.getByRole('button', { name: 'Create issue' })).toBeInTheDocument()
    expect(screen.queryByTestId('filters')).not.toBeInTheDocument()
  })

  it('offers to create the first issue, but not in an archived project', () => {
    state.list = loaded(0)
    renderView({ page: 'all' })
    expect(screen.getByText('No issues yet')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Create issue' })).toHaveLength(1)
    renderView({ page: 'project', projectKey: 'LEG' }, true)
    expect(screen.getAllByText('No issues yet')).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: 'Create issue' })).toHaveLength(1)
  })

  it('keeps the list, marked as old, while other filters load', () => {
    state.list = { ...loaded(2), isPlaceholderData: true }
    renderView()
    expect(screen.getByTestId('table').parentElement).toHaveAttribute('aria-busy', 'true')
  })

  it('offers to try again when it cannot load', async () => {
    state.list = { data: undefined, error: new ApiError({ status: 500 }), isError: true, isPlaceholderData: false }
    renderView()
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the issues.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
    expect(state.retry).toHaveBeenCalledOnce()
  })

  it('keeps showing the issues when only fetching them again failed', () => {
    state.list = { ...loaded(2), error: new ApiError({ status: 500 }), isError: true }
    renderView()
    expect(screen.getByTestId('table')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
