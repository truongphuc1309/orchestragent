import { LayoutGrid, List, Plus } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAgents } from '@/features/agent/hooks'
import { useProjects } from '@/features/project/hooks'
import type { Project } from '@/features/project/schemas'
import { useStatuses } from '@/features/status/hooks'
import { useMembers } from '@/features/workspace/hooks'
import { useWorkspace } from '@/features/workspace/workspaceContext'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { hasFilters, pruneStatuses, useIssueFilters, useIssueViewStore, type IssueFilters } from '../filters'
import { useIssues } from '../hooks'
import { CreateIssueDialog } from './CreateIssueDialog'
import { IssueBoard } from './IssueBoard'
import { IssueFiltersBar } from './IssueFiltersBar'
import { IssueList } from './IssueList'

interface Props {
  /** Show only the issues of this project (a project page); without it, the issues of every project. */
  project?: Project
  heading: ReactNode
  /** Under the heading, for example a note that the project is archived. */
  notice?: ReactNode
}

/**
 * Issues as a board or a list, with the filters that are remembered per workspace. On a project page the
 * project filter is fixed to that project and new issues go there.
 */
export function IssuesView({ project, heading, notice }: Props) {
  const workspace = useWorkspace()
  const saved = useIssueFilters(workspace.id)
  const view = useIssueViewStore((state) => state.view)
  const setView = useIssueViewStore((state) => state.setView)
  const setFilters = useIssueViewStore((state) => state.setFilters)
  const statuses = useStatuses(workspace.id)
  // A saved filter may name a status that was deleted since: it is dropped as soon as the statuses are known.
  const knownStatusIds = useMemo(() => new Set((statuses.data ?? []).map((status) => status.id)), [statuses.data])
  const savedFilters = statuses.isSuccess ? pruneStatuses(saved, knownStatusIds) : saved
  const filters: IssueFilters = project ? { ...savedFilters, projects: [project.id] } : savedFilters
  // The issues wait for the statuses: a board needs its columns, and the filter needs to know which statuses exist.
  const issues = useIssues(workspace.id, filters, statuses.isSuccess)
  const members = useMembers(workspace.id)
  const agents = useAgents(workspace.id)
  // Archived projects too: their issues still show, so they need a name and a filter entry.
  const projects = useProjects(workspace.id, true)
  const projectNames = useMemo(
    () => new Map((projects.data ?? []).map((candidate) => [candidate.id, candidate.name])),
    [projects.data],
  )
  const [creating, setCreating] = useState<{ statusId?: string } | null>(null)

  const canCreate = project === undefined || !project.archived
  const noProjects = project === undefined && projects.isSuccess && projects.data.length === 0
  // A project page keeps the other saved filters but not the project choice, which belongs to the Issues page.
  const changeFilters = (next: IssueFilters) =>
    setFilters(workspace.id, project ? { ...next, projects: saved.projects } : next)
  const shownFilters = project ? { ...filters, projects: [] } : filters

  return (
    // Fills the room the page leaves. The board must not grow with its cards (that would push the columns past the
    // screen instead of scrolling them), so it may shrink to that room; a list just grows and the page scrolls.
    <div className={cn('flex flex-1 flex-col gap-4', view === 'board' && 'min-h-0')}>
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">{heading}</div>
        {canCreate && (
          <Button onClick={() => setCreating({})}>
            <Plus />
            Create issue
          </Button>
        )}
      </div>
      {notice}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <IssueFiltersBar
          filters={shownFilters}
          onChange={changeFilters}
          members={members.data ?? []}
          agents={agents.data ?? []}
          statuses={statuses.data ?? []}
          projects={project ? undefined : (projects.data ?? [])}
        />
        <Tabs value={view} onValueChange={(value) => setView(value === 'list' ? 'list' : 'board')}>
          <TabsList variant="line" aria-label="View">
            <TabsTrigger value="board">
              <LayoutGrid />
              Board
            </TabsTrigger>
            <TabsTrigger value="list">
              <List />
              List
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {noProjects ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed p-6 text-center">
          <p className="text-muted-foreground">
            Issues live in projects, and {workspace.name} has none yet. Create the first project, then its issues.
          </p>
          <Button asChild>
            <Link to={`/w/${workspace.slug}/projects`}>Create a project first</Link>
          </Button>
        </div>
      ) : statuses.isError ? (
        <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
          Could not load the statuses.
          <Button variant="secondary" size="sm" onClick={() => void statuses.refetch()}>
            Try again
          </Button>
        </div>
      ) : issues.isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <span className="sr-only">Loading issues…</span>
        </div>
      ) : issues.isError ? (
        <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
          Could not load the issues.
          <Button variant="secondary" size="sm" onClick={() => void issues.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          {issues.data.total > issues.data.items.length && (
            <p role="status" className="text-sm text-muted-foreground">
              Showing the newest {issues.data.items.length} of {issues.data.total} issues. Use filters to narrow them down.
            </p>
          )}
          {view === 'board' ? (
            <IssueBoard
              workspaceId={workspace.id}
              workspaceSlug={workspace.slug}
              issues={issues.data.items}
              statuses={statuses.data ?? []}
              projectNames={project ? undefined : projectNames}
              onCreate={canCreate ? (statusId) => setCreating({ statusId }) : undefined}
            />
          ) : issues.data.items.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-muted-foreground">
              {hasFilters(shownFilters)
                ? 'No issues match these filters.'
                : canCreate
                  ? 'No issues yet. Create the first one.'
                  : 'This project has no issues.'}
            </p>
          ) : (
            <IssueList
              workspaceId={workspace.id}
              issues={issues.data.items}
              workspaceSlug={workspace.slug}
              projectNames={project ? undefined : projectNames}
            />
          )}
        </>
      )}

      <CreateIssueDialog
        workspace={workspace}
        open={creating !== null}
        onOpenChange={(open) => !open && setCreating(null)}
        initialStatusId={creating?.statusId}
        initialProjectId={project?.id}
      />
    </div>
  )
}
