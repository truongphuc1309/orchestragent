import { Info } from 'lucide-react'
import { canManageStatuses, StatusSettings, useStatuses } from '@/features/status'
import { useCurrentWorkspace } from '@/features/workspace'
import { failureMessage } from '@/shared/api/failureMessage'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** Settings > Statuses: what the categories mean, and the statuses in them (UI-SPEC 6.14). */
export function StatusesPage() {
  const workspace = useCurrentWorkspace()
  const statuses = useStatuses(workspace.id)

  let content
  if (statuses.isPending) {
    content = (
      <div role="status" aria-label="Loading the statuses" className="flex flex-col gap-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    )
  } else if (statuses.isError) {
    content = (
      <Notice
        tone="danger"
        action={
          <Button size="sm" onClick={() => void statuses.refetch()}>
            Try again
          </Button>
        }
      >
        {failureMessage(statuses.error, 'Could not load the statuses.')}
      </Notice>
    )
  } else {
    content = (
      <>
        <StatusSettings workspace={workspace} statuses={statuses.data} />
        {!canManageStatuses(workspace.role) && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Info aria-hidden="true" className="size-4 shrink-0" />
            Only owners and admins can add, edit, move and delete statuses.
          </p>
        )}
      </>
    )
  }

  return (
    <>
      <h1 className="text-2xl leading-7 font-semibold">Statuses</h1>
      <Notice>
        Categories decide what a status means. <b>To do</b> is not started, <b>In progress</b> is being worked on (agents run
        here), and <b>Done</b> is finished (agents stop).
      </Notice>
      {content}
    </>
  )
}
