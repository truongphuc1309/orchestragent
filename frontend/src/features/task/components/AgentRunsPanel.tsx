import { useState } from 'react'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { useTasks } from '../hooks'
import { runsInProgress, type Task } from '../schemas'
import { TaskLogDialog } from './TaskLogDialog'
import { TaskRunCard } from './TaskRunCard'

/**
 * "Run history" on the issue page: the runs of agents on this issue that are over, newest first, with how long and
 * how much each took and a button for its log. Runs that are going on, and the failure of an agent's newest run (which
 * can be retried), are shown among the comments instead (see {@code AgentActivity}). It shows nothing until a run has
 * ended.
 */
export function AgentRunsPanel({ workspaceId, issueId }: { workspaceId: string; issueId: string }) {
  const tasks = useTasks(workspaceId, issueId)
  const [logOf, setLogOf] = useState<Task | null>(null)

  if (tasks.isPending) {
    return (
      <div aria-busy="true">
        <Skeleton className="h-16 w-full" />
        <span className="sr-only">Loading the agent runs…</span>
      </div>
    )
  }
  if (tasks.isError) {
    return (
      <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
        Could not load the agent runs.
        <Button variant="secondary" size="sm" onClick={() => void tasks.refetch()}>
          Try again
        </Button>
      </div>
    )
  }
  const all = tasks.data
  // The list is newest first; the oldest run is run 1.
  const numberOf = (task: Task) => all.length - all.indexOf(task)
  const inProgress = runsInProgress(all)
  const finished = all.filter((task) => !inProgress.includes(task))
  if (finished.length === 0) {
    return null
  }
  const logged = logOf === null ? null : (all.find((task) => task.id === logOf.id) ?? logOf)
  return (
    <section aria-labelledby="runs-heading" className="flex flex-col gap-3">
      <h2 id="runs-heading" className="text-base font-semibold">
        Run history
      </h2>
      <ul aria-label="Run history" className="m-0 flex flex-col gap-2 p-0">
        {finished.map((task) => (
          <TaskRunCard key={task.id} task={task} number={numberOf(task)} onViewLog={() => setLogOf(task)} />
        ))}
      </ul>
      <TaskLogDialog
        workspaceId={workspaceId}
        task={logged}
        number={logged === null ? 0 : numberOf(logged)}
        onClose={() => setLogOf(null)}
      />
    </section>
  )
}
