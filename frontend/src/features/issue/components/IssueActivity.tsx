import { ArrowRight } from 'lucide-react'
import { formatDateTime, formatRelative } from '@/shared/lib/time'
import type { Issue, IssueEvent, Person } from '../schemas'

/** "moved this from To do to Done", "assigned this to Minh Tran"... as it was called at that time. */
function told(event: IssueEvent): string {
  if (event.kind === 'status') return `moved this from ${event.statusFrom ?? ''} to ${event.statusTo ?? ''}`
  const { assigneeFrom: from, assigneeTo: to } = event
  const named = (person: Person) => (person.id === event.actor.id ? 'themselves' : person.name)
  if (to === null) return from === null ? 'unassigned this' : `unassigned ${named(from)}`
  return from === null ? `assigned this to ${named(to)}` : `changed the assignee from ${named(from)} to ${named(to)}`
}

function Line({ text, at }: { text: string; at: string }) {
  return (
    <li className="flex items-start gap-2 text-sm text-muted-foreground">
      <ArrowRight aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0 break-words">
        {text} · <time dateTime={at} title={formatDateTime(at)}>{formatRelative(at)}</time>
      </span>
    </li>
  )
}

/** What happened to an issue, oldest first: who created it, moved it and assigned it. Comments come with PLAN Step 6. */
export function IssueActivity({ issue, events }: { issue: Issue; events: readonly IssueEvent[] }) {
  return (
    <section aria-labelledby="activity-title" className="flex flex-col gap-4">
      <h2 id="activity-title" className="text-base font-semibold">
        Activity
      </h2>
      <ol className="flex flex-col gap-3">
        <Line text={`${issue.creator.name} created this issue`} at={issue.createdAt} />
        {events.map((event) => (
          <Line
            key={event.id}
            text={`${event.actor.name} ${told(event)}${event.source === 'cli' ? ' from the command line' : ''}`}
            at={event.createdAt}
          />
        ))}
      </ol>
    </section>
  )
}
