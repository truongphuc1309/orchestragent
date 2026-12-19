import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useContext, type ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkspaceLayout } from '@/app/layouts/WorkspaceLayout'
import { useCurrentWorkspace, type Workspace } from '@/features/workspace'
import { CreateIssueContext } from '@/features/issue'
import { ApiError } from '@/shared/api/errors'
import type { Crumb } from '@/shared/layouts/TopBar'
import { OTHER_WORKSPACE, SAMPLE_WORKSPACE } from '../../support/samples'
import { Where } from '../../support/where'

type Query = { data: Workspace[] | undefined; isPending: boolean; isError: boolean; error: Error | null }
type NavProps = { to: string; label: string; disabled?: boolean; collapsed?: boolean }
type ProjectsNavProps = { workspaceId: string; base: string; collapsed: boolean }
type SidebarProps = {
  header: ReactNode
  sections: { heading?: string; items: ReactNode }[]
  footer?: ReactNode
  collapsed?: boolean
  onToggleCollapsed?: () => void
  onClose?: () => void
}

const state = vi.hoisted(() => {
  const holder: {
    query: Query
    refetch: ReturnType<typeof vi.fn>
    markOpened: ReturnType<typeof vi.fn>
    collapsed: boolean
    toggle: ReturnType<typeof vi.fn>
    sidebars: SidebarProps[]
    nav: NavProps[]
    projects: ProjectsNavProps[]
    breadcrumb: Crumb[] | null
    shortcut: (() => void) | null
    dialog: { workspace: Workspace; projectKey?: string } | null
    switcher: { workspaces: Workspace[]; current: Workspace; collapsed?: boolean } | null
    account: Record<string, string> | null
    drawer: boolean
  } = {
    query: { data: undefined, isPending: true, isError: false, error: null },
    refetch: vi.fn(),
    markOpened: vi.fn(),
    collapsed: false,
    toggle: vi.fn(),
    sidebars: [],
    nav: [],
    projects: [],
    breadcrumb: null,
    shortcut: null,
    dialog: null,
    switcher: null,
    account: null,
    drawer: false,
  }
  return holder
})

vi.mock('@/features/workspace', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useWorkspaces: () => ({ ...state.query, refetch: state.refetch }),
  useMarkWorkspaceOpened: () => ({ mutate: state.markOpened }),
  WorkspaceSwitcher: (props: { workspaces: Workspace[]; current: Workspace; collapsed?: boolean }) => {
    state.switcher = props
    return <p>Switcher</p>
  },
}))
vi.mock('@/features/auth', () => ({
  AccountMenu: (props: Record<string, string>) => {
    state.account = props
    return <p>Account menu</p>
  },
}))
vi.mock('@/features/computer', () => ({ ConnectMachineCard: ({ to }: { to: string }) => <p>Connect card {to}</p> }))
vi.mock('@/features/issue', async () => {
  const { createContext } = await import('react')
  return {
    CreateIssueContext: createContext<(() => void) | null>(null),
    useCreateIssueKey: (open: () => void) => {
      state.shortcut = open
    },
    CreateIssueDialog: (props: { workspace: Workspace; projectKey?: string; onClose: () => void }) => {
      state.dialog = props
      return <button onClick={props.onClose}>Close the dialog</button>
    },
  }
})
vi.mock('@/features/project', () => ({
  projectPath: (base: string, key: string) => `${base}/projects/${key.toLowerCase()}`,
  ProjectsNav: (props: ProjectsNavProps) => {
    state.projects.push(props)
    return <span>Projects</span>
  },
}))
vi.mock('@/pages/error/WorkspaceNotFoundPage', () => ({ WorkspaceNotFoundPage: () => <p>Workspace not found page</p> }))
vi.mock('@/shared/hooks/useSidebarCollapsed', () => ({ useSidebarCollapsed: () => [state.collapsed, state.toggle] }))
vi.mock('@/shared/layouts/AppShell', () => ({
  AppShell: ({
    sidebar,
    topBar,
    children,
  }: {
    sidebar: (close?: () => void) => ReactNode
    topBar: (open: () => void) => ReactNode
    children: ReactNode
  }) => (
    <div>
      {sidebar()}
      {state.drawer && sidebar(() => {})}
      {topBar(() => {})}
      <main>{children}</main>
    </div>
  ),
}))
vi.mock('@/shared/layouts/Sidebar', () => ({
  Sidebar: (props: SidebarProps) => {
    state.sidebars.push(props)
    return (
      <nav aria-label="Main">
        {props.header}
        {props.sections.map((section) => (
          <div key={section.heading ?? 'top'}>{section.items}</div>
        ))}
        {props.footer}
      </nav>
    )
  },
}))
vi.mock('@/shared/layouts/NavItem', () => ({
  NavItem: (props: NavProps) => {
    state.nav.push(props)
    return <span>{props.label}</span>
  },
}))
vi.mock('@/shared/layouts/TopBar', () => ({
  TopBar: ({ breadcrumb, account, onCreateIssue }: { breadcrumb: Crumb[]; account: ReactNode; onCreateIssue: () => void }) => {
    state.breadcrumb = breadcrumb
    return (
      <header>
        <button onClick={onCreateIssue}>Top bar button</button>
        {account}
      </header>
    )
  },
}))

const ACME: Workspace = { ...SAMPLE_WORKSPACE }
const NINE: Workspace = { ...OTHER_WORKSPACE }

beforeEach(() => {
  state.query = { data: [ACME, NINE], isPending: false, isError: false, error: null }
  state.refetch = vi.fn()
  state.markOpened = vi.fn()
  state.collapsed = false
  state.toggle = vi.fn()
  state.sidebars = []
  state.nav = []
  state.projects = []
  state.breadcrumb = null
  state.shortcut = null
  state.dialog = null
  state.switcher = null
  state.account = null
  state.drawer = false
})

function Page() {
  const open = useContext(CreateIssueContext)
  return (
    <>
      <p>Page of {useCurrentWorkspace().name}</p>
      <button onClick={() => open?.()}>Page button</button>
    </>
  )
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/w/:key" element={<WorkspaceLayout />}>
          <Route path="my-issues" element={<Page />} />
          <Route path="issues" element={<Page />} />
          <Route path="issues/:issueKey" element={<Page />} />
          <Route path="settings/members" element={<Page />} />
          <Route path="settings/statuses" element={<Page />} />
          <Route path="projects" element={<Page />} />
          <Route path="projects/:projectKey" element={<Page />} />
          <Route path="somewhere" element={<Page />} />
        </Route>
      </Routes>
      <Where />
    </MemoryRouter>,
  )
}

const lastNav = () => state.nav.slice(-7)

describe('WorkspaceLayout', () => {
  it('shows skeletons while the workspaces load', () => {
    state.query = { data: undefined, isPending: true, isError: false, error: null }
    renderAt('/w/acme/issues')
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveAttribute('aria-busy', 'true')
  })

  it.each([
    [new ApiError({ status: 503 }), 'Orchestragent is temporarily unavailable. Try again in a moment.'],
    [new ApiError({ status: 500 }), 'Could not load this workspace.'],
  ])('offers to try again when the workspaces cannot load', async (error, message) => {
    state.query = { data: undefined, isPending: false, isError: true, error }
    renderAt('/w/acme/issues')
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })

  it('shows "Workspace not found" for a key that is not among the workspaces', () => {
    renderAt('/w/globex/issues')
    expect(screen.getByText('Workspace not found page')).toBeInTheDocument()
    expect(state.markOpened).not.toHaveBeenCalled()
  })

  it('finds the workspace whatever the case of the key, and moves to the lower-case address', () => {
    renderAt('/w/ACME/settings/members')
    expect(screen.getByTestId('where')).toHaveTextContent('/w/acme/settings/members')
    expect(screen.getByText('Page of Acme')).toBeInTheDocument()
  })

  it('gives the page its workspace and tells the server it was opened', () => {
    renderAt('/w/sn/issues')
    expect(screen.getByText('Page of Studio Nine')).toBeInTheDocument()
    expect(state.markOpened).toHaveBeenCalledWith(NINE.id)
    expect(state.markOpened).toHaveBeenCalledTimes(1)
  })

  it('puts the switcher, the entries in the design order and the machine card in the sidebar', () => {
    renderAt('/w/acme/issues')
    expect(state.switcher).toEqual({ workspaces: [ACME, NINE], current: ACME, collapsed: false })
    expect(lastNav().map(({ label, to, disabled }) => [label, to, disabled === true])).toEqual([
      ['My Issues', '/w/acme/my-issues', false],
      ['All issues', '/w/acme/issues', false],
      ['Inbox', '/w/acme/inbox', true],
      ['Agents', '/w/acme/agents', true],
      ['Machines', '/w/acme/machines', false],
      ['Usage', '/w/acme/usage', true],
      ['Settings', '/w/acme/settings', false],
    ])
    expect(state.projects.at(-1)).toEqual({ workspaceId: ACME.id, base: '/w/acme', collapsed: false })
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveTextContent(/My IssuesAll issuesInboxProjectsAgentsMachines/)
    expect(state.sidebars.at(-1)?.sections.map((section) => section.heading)).toEqual([undefined, 'Workspace'])
    expect(screen.getByText('Connect card /w/acme/machines')).toBeInTheDocument()
  })

  it('collapses the side sidebar but never the drawer', () => {
    state.collapsed = true
    state.drawer = true
    renderAt('/w/acme/issues')
    const [side, drawer] = state.sidebars.slice(-2)
    expect(side?.collapsed).toBe(true)
    expect(state.projects.slice(-2).map(({ collapsed }) => collapsed)).toEqual([true, false])
    expect(side?.onToggleCollapsed).toBe(state.toggle)
    expect(side?.onClose).toBeUndefined()
    expect(drawer?.collapsed).toBe(false)
    expect(drawer?.onToggleCollapsed).toBeUndefined()
    expect(drawer?.onClose).toBeTypeOf('function')
  })

  it('gives the account menu the workspace, the role and the links', () => {
    renderAt('/w/acme/issues')
    expect(state.account).toEqual({
      workspaceName: 'Acme',
      roleLabel: 'Owner',
      profileHref: '/w/acme/settings/profile',
      settingsHref: '/w/acme/settings',
    })
  })

  it.each([
    ['/w/acme/my-issues', ['My Issues']],
    ['/w/acme/issues', ['All issues']],
    [
      '/w/acme/issues/web-12',
      [{ label: 'All issues', to: '/w/acme/issues' }, { label: 'WEB', to: '/w/acme/projects/web' }, 'WEB-12'],
    ],
    ['/w/acme/issues/nonsense', [{ label: 'All issues', to: '/w/acme/issues' }, 'NONSENSE']],
    ['/w/acme/settings/members', ['Settings', 'Members']],
    ['/w/acme/settings/statuses', ['Settings', 'Statuses']],
    ['/w/acme/projects', ['Projects']],
    ['/w/acme/projects/', ['Projects']],
    ['/w/acme/projects/web', [{ label: 'Projects', to: '/w/acme/projects' }, 'WEB']],
    ['/w/acme/somewhere', ['Acme']],
  ])('names %s in the breadcrumb', (path, breadcrumb) => {
    renderAt(path)
    expect(state.breadcrumb).toEqual(breadcrumb)
  })

  it.each(['Top bar button', 'Page button', 'the key C'])('opens one dialog for a new issue from: %s', async (way) => {
    renderAt('/w/acme/issues')
    expect(state.dialog).toBeNull()
    if (way === 'the key C') act(() => state.shortcut?.())
    else await userEvent.click(screen.getByRole('button', { name: way }))
    expect(state.dialog).toMatchObject({ workspace: ACME, projectKey: undefined })
    await userEvent.click(screen.getByRole('button', { name: 'Close the dialog' }))
    expect(screen.queryByRole('button', { name: 'Close the dialog' })).not.toBeInTheDocument()
  })

  it('tells the dialog which project page it was opened on', async () => {
    renderAt('/w/acme/projects/web')
    await userEvent.click(screen.getByRole('button', { name: 'Top bar button' }))
    expect(state.dialog?.projectKey).toBe('WEB')
  })
})
