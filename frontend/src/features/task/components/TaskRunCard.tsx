import { formatCost, formatDuration, formatTokens } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { TRIGGER_LABEL, type Task } from '../schemas'
import { TaskStatusLozenge } from './TaskStatusLozenge'

interface Props {
  task: Task
  /** Which run of the issue this is in time order: 1 for the first, 2 for the next, and so on. */
  number: number
  onViewLog: () => void
}

/** How long a run took. */
function duration(task: Task): string {
  if (task.startedAt === null || task.finishedAt === null) {
    return '—'
  }
  return formatDuration(new Date(task.finishedAt).getTime() - new Date(task.startedAt).getTime())
}

function usage(task: Task): string | null {
  const parts: string[] = []
  if (task.inputTokens !== null || task.outputTokens !== null) {
    parts.push(`${formatTokens(task.inputTokens ?? 0)} in / ${formatTokens(task.outputTokens ?? 0)} out tokens`)
  }
  if (task.costUsd !== null) {
    parts.push(formatCost(task.costUsd))
  }
  return parts.length === 0 ? null : parts.join(' · ')
}

/** One finished run of an agent: its state, how long and how much, and a button for its log. */
export function TaskRunCard({ task, number, onViewLog }: Props) {
  const cost = usage(task)

  return (
    <li className="flex list-none flex-col gap-2 rounded-md border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <TaskStatusLozenge status={task.status} />
        <span className="font-medium">Run {number}</span>
        <span className="text-sm text-muted-foreground">
          {TRIGGER_LABEL[task.trigger]} · {task.agentName}
          {task.runtime && ` on ${task.runtime.deviceName}`}
          {task.attempt > 1 && ` · attempt ${task.attempt}`}
        </span>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" aria-label={`View log of run ${number}`} onClick={onViewLog}>
          View log
        </Button>
      </div>

      <p className="m-0 text-sm text-muted-foreground">
        {duration(task)}
        {cost && ` · ${cost}`}
      </p>

      {task.status === 'failed' && task.error && (
        <p role="note" className="m-0 text-sm whitespace-pre-wrap break-words text-destructive">
          {task.error}
        </p>
      )}
    </li>
  )
}
