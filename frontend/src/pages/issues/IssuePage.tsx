import { SearchX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { IssueDetail, useIssue, useIssueChoices } from '@/features/issue'
import { useCurrentWorkspace, workspacePath } from '@/features/workspace'
import { isApiError } from '@/shared/api/errors'
import { failureMessage } from '@/shared/api/failureMessage'
import { EmptyState } from '@/shared/components/EmptyState'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** `/w/:key/issues/:issueKey`: one issue, found by its key in any case. */
export function IssuePage() {
  const { issueKey = '' } = useParams()
  const key = issueKey.toUpperCase()
  const workspace = useCurrentWorkspace()
  const issue = useIssue(workspace.id, key)
  const { choices, error: choicesError, retry } = useIssueChoices(workspace.id)

  // Also when an older answer is still there: the issue has been deleted since.
  if (isApiError(issue.error, 404, 'issue.not_found')) {
    return (
      <div className="flex flex-col gap-6 p-4 md:p-6">
        <h1 className="text-2xl leading-7 font-semibold">Issue not found</h1>
        <EmptyState
          icon={SearchX}
          title={
            <>
              There is no issue <span className="font-mono break-all">{key}</span> in {workspace.name}.
            </>
          }
          description="It may have been deleted."
          action={
            <Button asChild>
              <Link to={`${workspacePath(workspace.key)}/issues`}>All issues</Link>
            </Button>
          }
        />
      </div>
    )
  }
  const error = choicesError ?? (issue.data === undefined ? issue.error : null)
  if (error !== null) {
    return (
      <div className="p-4 md:p-6">
        <Notice
          tone="danger"
          action={
            <Button
              size="sm"
              onClick={() => {
                retry()
                if (issue.isError) void issue.refetch()
              }}
            >
              Try again
            </Button>
          }
        >
          {failureMessage(error, 'Could not load this issue.')}
        </Notice>
      </div>
    )
  }
  if (issue.data === undefined || choices === undefined) {
    return (
      <div role="status" aria-label="Loading the issue" className="flex max-w-[848px] flex-col gap-6 p-4 md:px-8 md:py-6">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-32" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    )
  }
  return <IssueDetail key={issue.data.issue.id} workspace={workspace} details={issue.data} choices={choices} />
}
