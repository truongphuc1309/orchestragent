import { memo } from 'react'
import { Link } from 'react-router'
import { formatDateTime, formatRelative } from '@/shared/lib/time'
import { useEditIssue, type IssueChoices } from '../hooks'
import { issuePath } from '../rules'
import type { Issue } from '../schemas'
import { AssigneeField } from './AssigneeField'
import { EditableTitle } from './EditableTitle'
import { PriorityField } from './PriorityField'
import { StatusField } from './StatusField'

/** One issue of a list; its title, status, priority and assignee change in place. Memoised: a list can have 500 of them. */
export const IssueRow = memo(function IssueRow({
  workspaceId,
  base,
  issue,
  choices,
  showProject,
}: {
  workspaceId: string
  base: string
  issue: Issue
  choices: IssueChoices
  showProject: boolean
}) {
  const { change, pending } = useEditIssue(workspaceId, issue.key)
  const readOnly = issue.project.archived
  const path = issuePath(base, issue.key)
  return (
    <tr className="h-10">
      <td className="px-3 font-mono text-xs whitespace-nowrap text-muted-foreground">
        <Link to={path} tabIndex={-1} className="hover:underline">
          {issue.key}
        </Link>
      </td>
      <td className="px-3 py-1">
        <EditableTitle issueKey={issue.key} title={issue.title} readOnly={readOnly} onSave={(title) => change({ title })}>
          <Link
            to={path}
            title={issue.title}
            className="rounded-sm font-semibold break-words outline-none hover:underline max-md:line-clamp-2 md:truncate focus-visible:outline-2 focus-visible:outline-ring"
          >
            {issue.title}
          </Link>
        </EditableTitle>
      </td>
      {showProject && (
        <td className="hidden truncate px-3 text-muted-foreground xl:table-cell" title={issue.project.name}>
          {issue.project.name}
        </td>
      )}
      <td className="px-3">
        <StatusField
          name={`Status of ${issue.key}`}
          status={issue.status}
          statuses={choices.statuses}
          look="row"
          readOnly={readOnly}
          busy={pending}
          onChange={(statusId) => void change({ statusId })}
        />
      </td>
      <td className="hidden px-3 md:table-cell">
        <PriorityField
          name={`Priority of ${issue.key}`}
          priority={issue.priority}
          look="row"
          readOnly={readOnly}
          busy={pending}
          onChange={(priority) => void change({ priority })}
        />
      </td>
      <td className="hidden px-3 lg:table-cell">
        <AssigneeField
          name={`Assignee of ${issue.key}`}
          assignee={issue.assignee}
          members={choices.members}
          meId={choices.meId}
          look="row"
          readOnly={readOnly}
          busy={pending}
          onChange={(assigneeId) => void change({ assigneeId })}
        />
      </td>
      <td className="hidden px-3 whitespace-nowrap text-muted-foreground xl:table-cell" title={formatDateTime(issue.updatedAt)}>
        {formatRelative(issue.updatedAt)}
      </td>
    </tr>
  )
})
