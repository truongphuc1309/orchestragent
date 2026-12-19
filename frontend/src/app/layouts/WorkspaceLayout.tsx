import { Bot, ChartColumn, CircleDot, CircleUserRound, Inbox, Monitor, Settings } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useParams } from 'react-router'
import { AccountMenu } from '@/features/auth'
import { ConnectMachineCard } from '@/features/computer'
import { CreateIssueContext, CreateIssueDialog, useCreateIssueKey } from '@/features/issue'
import { projectPath, ProjectsNav } from '@/features/project'
import {
  CurrentWorkspaceContext,
  HOME_PAGE,
  roleLabel,
  useMarkWorkspaceOpened,
  useWorkspaces,
  WorkspaceSwitcher,
  workspacePath,
  type Workspace,
} from '@/features/workspace'
import { WorkspaceNotFoundPage } from '@/pages/error/WorkspaceNotFoundPage'
import { ApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { useSidebarCollapsed } from '@/shared/hooks/useSidebarCollapsed'
import { AppShell } from '@/shared/layouts/AppShell'
import { NavItem } from '@/shared/layouts/NavItem'
import { Sidebar } from '@/shared/layouts/Sidebar'
import { TopBar, type Crumb } from '@/shared/layouts/TopBar'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

const PAGES: Record<string, string[]> = {
  [HOME_PAGE]: ['My Issues'],
  issues: ['All issues'],
  projects: ['Projects'],
  machines: ['Machines'],
  'settings/information': ['Settings', 'Information'],
  'settings/members': ['Settings', 'Members'],
  'settings/statuses': ['Settings', 'Statuses'],
  'settings/profile': ['Settings', 'Profile'],
}

/** The key of the project whose page this is, in capitals. */
function projectKeyOf(page: string): string | undefined {
  return /^projects\/([^/]+)$/.exec(page)?.[1]?.toUpperCase()
}

/** The page's place, from the part of the address after the workspace; null for an address without a page. */
function breadcrumbOf(page: string, base: string): Crumb[] | null {
  const project = projectKeyOf(page)
  if (project !== undefined) return [{ label: 'Projects', to: `${base}/projects` }, project]
  const issue = /^issues\/([^/]+)$/.exec(page)?.[1]?.toUpperCase()
  if (issue === undefined) return PAGES[page] ?? null
  const all = { label: 'All issues', to: `${base}/issues` }
  const inProject = /^([A-Z]+)-\d+$/.exec(issue)?.[1]
  return inProject === undefined ? [all, issue] : [all, { label: inProject, to: projectPath(base, inProject) }, issue]
}

function ShellLoading() {
  return (
    <div className="flex h-svh overflow-hidden">
      <nav aria-label="Main" aria-busy="true" className="hidden w-60 shrink-0 flex-col gap-3 border-r p-3 md:flex">
        <Skeleton className="h-6 w-3/4" />
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-3.5 w-4/5" />
        ))}
        <Skeleton className="mt-2 h-2.5 w-2/5" />
        {[5, 6, 7].map((n) => (
          <Skeleton key={n} className="h-3.5 w-3/4" />
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center justify-between border-b px-4">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="size-7 rounded-full" />
        </header>
        <main role="status" aria-label="Loading" className="flex flex-col gap-4 p-6">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-44" />
          <Skeleton className="h-18" />
        </main>
      </div>
    </div>
  )
}

/** The frame around a page of `current`, and the dialog for a new issue, which any page can open. */
function Shell({ workspaces, current, pathname }: { workspaces: Workspace[]; current: Workspace; pathname: string }) {
  const [collapsed, toggleCollapsed] = useSidebarCollapsed()
  const [creating, setCreating] = useState(false)
  const openCreateIssue = useCallback(() => setCreating(true), [])
  useCreateIssueKey(openCreateIssue)

  const base = workspacePath(current.key)
  const page = pathname.slice(base.length + 1).replace(/\/$/, '')
  const breadcrumb = breadcrumbOf(page, base) ?? [current.name]

  return (
    <CurrentWorkspaceContext.Provider value={current}>
      <CreateIssueContext.Provider value={openCreateIssue}>
        <AppShell
          collapsed={collapsed}
          sidebar={(closeDrawer) => {
            const small = closeDrawer === undefined && collapsed
            return (
              <Sidebar
                collapsed={small}
                onToggleCollapsed={closeDrawer === undefined ? toggleCollapsed : undefined}
                onClose={closeDrawer}
                header={<WorkspaceSwitcher workspaces={workspaces} current={current} collapsed={small} />}
                sections={[
                  {
                    items: (
                      <>
                        <NavItem to={`${base}/${HOME_PAGE}`} icon={CircleUserRound} label="My Issues" collapsed={small} />
                        <NavItem to={`${base}/issues`} icon={CircleDot} label="All issues" collapsed={small} />
                        <NavItem to={`${base}/inbox`} icon={Inbox} label="Inbox" collapsed={small} disabled />
                        <ProjectsNav workspaceId={current.id} base={base} collapsed={small} />
                        <NavItem to={`${base}/agents`} icon={Bot} label="Agents" collapsed={small} disabled />
                      </>
                    ),
                  },
                  {
                    heading: 'Workspace',
                    items: (
                      <>
                        <NavItem to={`${base}/machines`} icon={Monitor} label="Machines" collapsed={small} />
                        <NavItem to={`${base}/usage`} icon={ChartColumn} label="Usage" collapsed={small} disabled />
                        <NavItem to={`${base}/settings`} icon={Settings} label="Settings" collapsed={small} />
                      </>
                    ),
                  },
                ]}
                // No machine is ever online until runtimes exist (Step 7), so the note always shows.
                footer={<ConnectMachineCard to={`${base}/machines`} />}
              />
            )
          }}
          topBar={(openDrawer) => (
            <TopBar
              breadcrumb={breadcrumb}
              onOpenMenu={openDrawer}
              onCreateIssue={openCreateIssue}
              account={
                <AccountMenu
                  workspaceName={current.name}
                  roleLabel={roleLabel(current.role)}
                  profileHref={`${base}/settings/profile`}
                  settingsHref={`${base}/settings`}
                />
              }
            />
          )}
        >
          <Outlet />
        </AppShell>
        {creating && (
          <CreateIssueDialog workspace={current} projectKey={projectKeyOf(page)} onClose={() => setCreating(false)} />
        )}
      </CreateIssueContext.Provider>
    </CurrentWorkspaceContext.Provider>
  )
}

/**
 * Every page of a workspace (`/w/:key/...`, design D11): finds the workspace by its key in the person's list (an
 * outsider's key and an unknown key look the same), tells the server it was opened, and draws the shell around the
 * page. A key in capitals is replaced by its lower-case address.
 */
export function WorkspaceLayout() {
  const { key = '' } = useParams()
  const { pathname } = useLocation()
  const workspaces = useWorkspaces()
  const { mutate: markOpened } = useMarkWorkspaceOpened()
  const current = workspaces.data?.find((workspace) => workspace.key.toLowerCase() === key.toLowerCase())
  const currentId = current?.id

  useEffect(() => {
    if (currentId !== undefined) markOpened(currentId)
  }, [currentId, markOpened])

  if (workspaces.isPending) return <ShellLoading />
  if (workspaces.isError) {
    return (
      <main className="flex min-h-svh items-center justify-center p-6">
        <Notice
          tone="danger"
          className="max-w-md"
          action={
            <Button size="sm" onClick={() => void workspaces.refetch()}>
              Try again
            </Button>
          }
        >
          {workspaces.error instanceof ApiError && workspaces.error.retryable
            ? 'Orchestragent is temporarily unavailable. Try again in a moment.'
            : 'Could not load this workspace.'}
        </Notice>
      </main>
    )
  }
  if (current === undefined) return <WorkspaceNotFoundPage />
  if (key !== key.toLowerCase()) {
    return <Navigate replace to={pathname.replace(`/w/${key}`, workspacePath(current.key))} />
  }

  return <Shell workspaces={workspaces.data} current={current} pathname={pathname} />
}
