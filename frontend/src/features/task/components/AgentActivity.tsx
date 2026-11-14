import { useState } from 'react'
import { toast } from 'sonner'
import { messageOf } from '@/shared/api/errors'
import { AgentAvatar } from '@/shared/components/AgentAvatar'
import { Button } from '@/shared/ui/button'
import { useCancelTask, useRetryTask, useTasks } from '../hooks'
import { runsInProgress, type Task } from '../schemas'
import { TaskLogDialog } from './TaskLogDialog'
import { TypingDots } from './TypingDots'

/** What an agent that has not produced its answer yet is doing, in a few words. */
function activeText(task: Task): string {
  switch (task.status) {
    case 'queued':
      return 'is waiting for a computer to pick up the work'
    case 'dispatched':
      return 'is starting'
    default:
      return 'is running'
  }
}

/**
 * The runs the comments are waiting for: an agent that is working shows as a "typing" bubble after the last comment,
 * with a button for its log (and one to cancel it); a run that failed shows its error with a retry. A run that
 * completed shows nothing here: its answer is the next comment. Only the newest run of an agent can show a failure, so it
 * disappears when the agent is started again.
 *
 * A retry is not offered for a run that was started by a mention: the server refuses it (the agent is not the
 * assignee), and the person can mention the agent again.
 */
export function AgentActivity({ workspaceId, issueId }: { workspaceId: string; issueId: string }) {
  const tasks = useTasks(workspaceId, issueId)
  const cancel = useCancelTask(workspaceId)
  const retry = useRetryTask(workspaceId)
  const [logOf, setLogOf] = useState<Task | null>(null)

  // Without the list there is nothing to show; the run history under the description says that it failed to load.
  if (!tasks.isSuccess) {
    return null
  }
  const all = tasks.data
  const numberOf = (task: Task) => all.length - all.indexOf(task)

  const shown = runsInProgress(all)
  const logged = logOf === null ? null : (all.find((task) => task.id === logOf.id) ?? logOf)

  return (
    <>
      {shown.length > 0 && (
        <ul aria-label="Agent activity" className="m-0 flex flex-col gap-3 p-0">
          {shown.map((task) => {
            const failed = task.status === 'failed'
            return (
              <li key={task.id} className="flex list-none gap-3">
                <AgentAvatar avatarUrl={null} size="sm" />
                <div
                  className={
                    failed
                      ? 'flex min-w-0 flex-1 flex-col gap-2 rounded-md border border-destructive/40 bg-card p-3'
                      : 'flex min-w-0 flex-1 flex-col gap-2 rounded-md border bg-card p-3'
                  }
                >
                  <p className="m-0 flex flex-wrap items-center gap-2">
                    <span className="font-medium">{task.agentName}</span>
                    {failed ? (
                      <span className="text-destructive">could not finish this run</span>
                    ) : (
                      <>
                        <span role="status" className="text-muted-foreground">
                          {activeText(task)}
                        </span>
                        <TypingDots />
                      </>
                    )}
                  </p>
                  {failed && (
                    <p role="note" className="m-0 text-sm whitespace-pre-wrap break-words text-destructive">
                      {task.error ?? 'The agent reported no explanation.'}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={`View log of run ${numberOf(task)}`}
                      onClick={() => setLogOf(task)}
                    >
                      View log
                    </Button>
                    {!failed && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Cancel run ${numberOf(task)}`}
                        disabled={cancel.isPending}
                        onClick={() =>
                          cancel.mutate(task.id, {
                            onError: (error) => toast.error(messageOf(error, 'Could not cancel the run.')),
                          })
                        }
                      >
                        Cancel
                      </Button>
                    )}
                    {failed && task.trigger !== 'mention' && (
                      <Button
                        size="sm"
                        aria-label={`Retry run ${numberOf(task)}`}
                        disabled={retry.isPending}
                        onClick={() =>
                          retry.mutate(task.id, {
                            onSuccess: () => toast.success('The run is queued again'),
                            onError: (error) => toast.error(messageOf(error, 'Could not retry the run.')),
                          })
                        }
                      >
                        Retry
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <TaskLogDialog
        workspaceId={workspaceId}
        task={logged}
        number={logged === null ? 0 : numberOf(logged)}
        onClose={() => setLogOf(null)}
      />
    </>
  )
}
