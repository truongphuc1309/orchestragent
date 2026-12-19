import { Ellipsis, Link as LinkIcon, Trash2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { projectPath } from '@/features/project'
import { workspacePath, type Workspace } from '@/features/workspace'
import { failureMessage } from '@/shared/api/failureMessage'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { Notice } from '@/shared/components/Notice'
import { formatDateTime, formatRelative } from '@/shared/lib/time'
import { Button } from '@/shared/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { useDeleteIssue, useEditIssue, type IssueChoices } from '../hooks'
import { canDeleteIssue } from '../permissions'
import { issuePath } from '../rules'
import type { IssueDetails } from '../schemas'
import { AssigneeField } from './AssigneeField'
import { EditableTitle } from './EditableTitle'
import { IssueActivity } from './IssueActivity'
import { IssueDescription } from './IssueDescription'
import { PersonLabel } from './PersonLabel'
import { PriorityField } from './PriorityField'
import { StatusField } from './StatusField'

function Property({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-8 items-center gap-2">
      <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center">{children}</dd>
    </div>
  )
}

function Time({ at }: { at: string }) {
  return (
    <time dateTime={at} title={formatDateTime(at)}>
      {formatRelative(at)}
    </time>
  )
}

/** One issue: title, description and activity on the left, its properties on the right (below on narrow screens). */
export function IssueDetail({
  workspace,
  details: { issue, description, events },
  choices,
}: {
  workspace: Workspace
  details: IssueDetails
  choices: IssueChoices
}) {
  const base = workspacePath(workspace.key)
  const navigate = useNavigate()
  const { change, pending } = useEditIssue(workspace.id, issue.key)
  const remove = useDeleteIssue(workspace.id)
  const [deleting, setDeleting] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  const readOnly = issue.project.archived

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + issuePath(base, issue.key))
      toast.success('Link copied.')
    } catch {
      toast.error('Could not copy the link. Copy it from the address bar.')
    }
  }

  function confirmDelete() {
    remove.mutate(issue.key, {
      onSuccess: () => {
        toast.success(`${issue.key} was deleted.`)
        void navigate(`${base}/issues`, { replace: true })
      },
      onError: (error) => toast.error(failureMessage(error, `Could not delete ${issue.key}. Try again.`)),
    })
  }

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:px-8 md:py-6">
        <div className="flex max-w-[784px] flex-col gap-6">
          {readOnly && (
            <Notice tone="warning">
              {issue.project.name} is archived. Its issues can be read, and changed again after an owner or admin restores it.
            </Notice>
          )}
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <EditableTitle issueKey={issue.key} title={issue.title} large readOnly={readOnly} onSave={(title) => change({ title })}>
                <h1 className="min-w-0 text-2xl leading-7 font-semibold break-words">{issue.title}</h1>
              </EditableTitle>
            </div>
            <Button variant="subtle" size="sm" className="mt-0.5" onClick={() => void copyLink()}>
              <LinkIcon aria-hidden="true" /> Copy link
            </Button>
          </div>
          <IssueDescription
            description={description}
            readOnly={readOnly}
            onSave={(text) => change({ description: text })}
          />
          <IssueActivity issue={issue} events={events} />
        </div>
      </div>
      <aside
        aria-labelledby="properties-title"
        className="flex shrink-0 flex-col gap-4 border-t p-4 md:p-6 lg:w-80 lg:border-t-0 lg:border-l"
      >
        <h2 id="properties-title" className="text-base font-semibold">
          Properties
        </h2>
        <dl className="flex flex-col gap-2">
          <Property label="Status">
            <StatusField
              status={issue.status}
              statuses={choices.statuses}
              look="field"
              readOnly={readOnly}
              busy={pending}
              onChange={(statusId) => void change({ statusId })}
            />
          </Property>
          <Property label="Assignee">
            <AssigneeField
              assignee={issue.assignee}
              members={choices.members}
              meId={choices.meId}
              look="field"
              readOnly={readOnly}
              busy={pending}
              onChange={(assigneeId) => void change({ assigneeId })}
            />
          </Property>
          <Property label="Priority">
            <PriorityField
              priority={issue.priority}
              look="field"
              readOnly={readOnly}
              busy={pending}
              onChange={(priority) => void change({ priority })}
            />
          </Property>
          <Property label="Project">
            <Link
              to={projectPath(base, issue.project.key)}
              className="flex min-w-0 items-baseline gap-2 rounded-sm outline-none hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="truncate">{issue.project.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{issue.project.key}</span>
            </Link>
          </Property>
          <Property label="Creator">
            <PersonLabel person={issue.creator} />
          </Property>
          <Property label="Created">
            <Time at={issue.createdAt} />
          </Property>
          <Property label="Updated">
            <Time at={issue.updatedAt} />
          </Property>
        </dl>
        {!readOnly && canDeleteIssue(workspace.role, choices.meId, issue) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button ref={menu} className="self-start">
                <Ellipsis aria-hidden="true" /> Issue actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                <Trash2 aria-hidden="true" /> Delete {issue.key}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </aside>
      <ConfirmDialog
        open={deleting}
        title={`Delete ${issue.key}?`}
        description={`"${issue.title}" and its activity are removed for everyone. This cannot be undone.`}
        confirmLabel="Delete issue"
        pending={remove.isPending}
        returnFocusTo={() => menu.current ?? undefined}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(false)}
      />
    </div>
  )
}
