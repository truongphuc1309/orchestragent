import type { IssueChoices } from '../hooks'
import type { Issue } from '../schemas'
import { IssueRow } from './IssueRow'

const HEAD = 'sticky top-0 z-10 border-b bg-card px-3 py-2 font-semibold'

/** A list of issues in the server's order (last updated first). On narrow screens the last columns are left out. */
export function IssueTable({
  caption,
  workspaceId,
  base,
  issues,
  choices,
  showProject,
}: {
  caption: string
  workspaceId: string
  /** The workspace's address (`/w/acme`). */
  base: string
  issues: readonly Issue[]
  choices: IssueChoices
  showProject: boolean
}) {
  return (
    <div className="rounded-md border bg-card">
      {/* Borders are separate: collapsed ones do not move with a sticky header. */}
      <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm [&_tbody_td]:border-b [&_tbody_tr:last-child_td]:border-b-0">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className={`${HEAD} w-22 rounded-tl-md md:w-24`}>Key</th>
            <th scope="col" className={HEAD}>Title</th>
            {showProject && <th scope="col" className={`${HEAD} hidden w-36 xl:table-cell`}>Project</th>}
            <th scope="col" className={`${HEAD} w-36 rounded-tr-md md:rounded-none`}>Status</th>
            <th scope="col" className={`${HEAD} hidden w-32 md:table-cell`}>Priority</th>
            <th scope="col" className={`${HEAD} hidden w-48 lg:table-cell`}>Assignee</th>
            <th scope="col" className={`${HEAD} hidden w-32 rounded-tr-md xl:table-cell`}>Updated</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <IssueRow
              key={issue.id}
              workspaceId={workspaceId}
              base={base}
              issue={issue}
              choices={choices}
              showProject={showProject}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
