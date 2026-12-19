import { CircleDot, CircleUserRound, SearchX } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { useCurrentWorkspace, workspacePath } from '@/features/workspace'
import { useMe } from '@/features/auth'
import { failureMessage } from '@/shared/api/failureMessage'
import { EmptyState } from '@/shared/components/EmptyState'
import { Notice } from '@/shared/components/Notice'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { dropUnknown, filterKey, isFiltered, NO_FILTERS, type IssueScope } from '../filters'
import { useIssueChoices, useIssues, useStoredFilters } from '../hooks'
import { MAX_LISTED } from '../rules'
import { CreateIssueButton } from './CreateIssueButton'
import { IssueFilters } from './IssueFilters'
import { IssueTable } from './IssueTable'

const CAPTIONS = { mine: 'My issues', all: 'All issues', project: 'Issues of this project' }

function Loading() {
  return (
    <div role="status" aria-label="Loading the issues" className="flex flex-col gap-4">
      <Skeleton className="h-8 w-96 max-w-full" />
      <div className="flex flex-col gap-4 rounded-md border bg-card p-3">
        {[1, 2, 3, 4, 5].map((n) => (
          <Skeleton key={n} className="h-4" />
        ))}
      </div>
    </div>
  )
}

function Nothing({ scope, base, readOnly }: { scope: IssueScope; base: string; readOnly: boolean }) {
  if (scope.page === 'mine') {
    return (
      <EmptyState
        icon={CircleUserRound}
        title="None of the issues are yours yet"
        description="Issues assigned to you or created by you show here."
        action={
          <span className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to={`${base}/issues`}>All issues</Link>
            </Button>
            <CreateIssueButton />
          </span>
        }
      />
    )
  }
  return <EmptyState icon={CircleDot} title="No issues yet" action={readOnly ? undefined : <CreateIssueButton />} />
}

/** Mounted again for another person, workspace or page, so that each reads its own filters. */
function FilteredIssues({ scope, storageKey, readOnly }: { scope: IssueScope; storageKey: string; readOnly: boolean }) {
  const workspace = useCurrentWorkspace()
  const base = workspacePath(workspace.key)
  const [stored, setFilters] = useStoredFilters(storageKey)
  const { choices, error: choicesError, retry } = useIssueChoices(workspace.id)
  const filters = useMemo(
    () =>
      choices === undefined
        ? stored
        : dropUnknown(stored, {
            projects: choices.projects.map((project) => project.key),
            statuses: choices.statuses.map((status) => status.id),
            people: choices.members.map((member) => member.userId),
          }),
    [stored, choices],
  )
  // A remembered filter has to be checked first; without one the issues load at the same time as everything else.
  const list = useIssues(workspace.id, scope, filters, choices !== undefined || !isFiltered(stored))

  const error = choicesError ?? (list.data === undefined ? list.error : null)
  if (error !== null) {
    return (
      <Notice
        tone="danger"
        action={
          <Button
            size="sm"
            onClick={() => {
              retry()
              if (list.isError) void list.refetch()
            }}
          >
            Try again
          </Button>
        }
      >
        {failureMessage(error, 'Could not load the issues.')}
      </Notice>
    )
  }
  if (choices === undefined || list.data === undefined) return <Loading />

  const { issues, more } = list.data
  if (issues.length === 0 && !isFiltered(filters) && !list.isPlaceholderData) {
    return <Nothing scope={scope} base={base} readOnly={readOnly} />
  }
  const showProject = scope.page !== 'project'
  return (
    <div className="flex flex-col gap-4">
      <IssueFilters filters={filters} choices={choices} showProject={showProject} onChange={setFilters} />
      {issues.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No issue matches the filters."
          action={<Button onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}
        />
      ) : (
        <div aria-busy={list.isPlaceholderData || undefined} className={cn('flex flex-col gap-3', list.isPlaceholderData && 'opacity-55')}>
          {more && (
            <Notice>Showing the {MAX_LISTED} most recently updated issues. Use filters to see others.</Notice>
          )}
          <IssueTable
            caption={CAPTIONS[scope.page]}
            workspaceId={workspace.id}
            base={base}
            issues={issues}
            choices={choices}
            showProject={showProject}
          />
        </div>
      )}
    </div>
  )
}

/** A list of issues with its filters and every state it can be in: one's own, the whole workspace, or one project. */
export function IssuesView({ scope, readOnly = false }: { scope: IssueScope; /** An archived project. */ readOnly?: boolean }) {
  const workspace = useCurrentWorkspace()
  const me = useMe()
  if (me.data === undefined) return <Loading />
  const storageKey = filterKey(me.data.id, workspace.id, scope)
  return <FilteredIssues key={storageKey} scope={scope} storageKey={storageKey} readOnly={readOnly} />
}
