import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { canManageProjects } from '@/features/project'
import { workspacePath, type Workspace } from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { failureMessage } from '@/shared/api/failureMessage'
import { MarkdownEditor } from '@/shared/components/MarkdownEditor'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Skeleton } from '@/shared/ui/skeleton'
import type { Priority } from '@constants/priority'
import { useCreateIssue, useIssueChoices, type IssueChoices } from '../hooks'
import { descriptionError, issuePath, TITLE_MAX_LENGTH, titleError } from '../rules'
import type { Issue } from '../schemas'
import { AssigneeField } from './AssigneeField'
import { FieldMenu } from './FieldMenu'
import { PriorityField } from './PriorityField'
import { StatusField } from './StatusField'

const TITLE_ID = 'issue-title'

/** Without an answer nobody knows whether the server created it, and sending it again could create it twice. */
function creationFailure(error: Error): string {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500)
    ? 'The server did not answer. The issue may have been created: look at All issues before you try again.'
    : failureMessage(error, 'Could not create the issue. Try again.')
}

/** A link inside a toast, which is drawn outside the router: a click stays in the app, a new tab still works. */
function CreatedToast({ issueKey, path, open }: { issueKey: string; path: string; open: () => void }) {
  return (
    <span>
      <a
        href={path}
        className="font-semibold text-primary underline"
        onClick={(event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey) return
          event.preventDefault()
          open()
        }}
      >
        {issueKey}
      </a>{' '}
      was created.
    </span>
  )
}

function IssueForm({
  workspace,
  choices,
  projectKey,
  onClose,
}: {
  workspace: Workspace
  choices: IssueChoices
  projectKey?: string
  onClose: () => void
}) {
  const base = workspacePath(workspace.key)
  const navigate = useNavigate()
  const create = useCreateIssue(workspace.id)
  const { projects, statuses, members, meId } = choices
  // An issue cannot move to another project, so with several to choose from nothing is chosen for the person.
  const given = projects.find((project) => project.key === projectKey) ?? (projects.length === 1 ? projects[0] : undefined)
  const [chosenKey, setChosenKey] = useState(given?.key ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [statusId, setStatusId] = useState<string | null>(null)
  const [priority, setPriority] = useState<Priority>('none')
  const [assigneeId, setAssigneeId] = useState<string | null>(null)
  const [another, setAnother] = useState(false)
  const [tried, setTried] = useState(false)
  const [created, setCreated] = useState<Issue | null>(null)
  const titleBox = useRef<HTMLInputElement>(null)

  // The form came after the dialog (its choices were still loading): the dialog has the keyboard focus by now. Otherwise the
  // dialog gives it to the title when it opens, once it knows what to give it back to.
  useEffect(() => {
    if (document.activeElement?.closest('[role="dialog"]')) titleBox.current?.focus()
  }, [])

  const project = projects.find((one) => one.key === chosenKey)
  const status = statuses.find((one) => one.id === statusId) ?? statuses.find((one) => one.category === 'todo')
  const assignee = members.find((member) => member.userId === assigneeId)
  const titleMessage = tried ? titleError(title) : null
  const projectMessage = tried && project === undefined ? 'Choose a project.' : null
  const textMessage = descriptionError(description)

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (create.isPending) return
    setTried(true)
    setCreated(null)
    if (project === undefined || status === undefined || titleError(title) !== null || textMessage !== null) return
    create.mutate(
      {
        project: project.key,
        title: title.trim(),
        description,
        statusId: status.id,
        priority,
        assigneeId: assignee?.userId ?? null,
      },
      {
        onSuccess: (issue) => {
          if (another) {
            setCreated(issue)
            setTitle('')
            setDescription('')
            setTried(false)
            titleBox.current?.focus()
            return
          }
          const path = issuePath(base, issue.key)
          const id: string | number = toast.success(
            <CreatedToast
              issueKey={issue.key}
              path={path}
              open={() => {
                // On a touch screen a tapped toast stays, over the page it has just opened.
                toast.dismiss(id)
                void navigate(path)
              }}
            />,
          )
          onClose()
        },
      },
    )
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-4">
        {created !== null && (
          <Notice tone="success">
            <Link to={issuePath(base, created.key)} className="font-semibold underline" onClick={onClose}>
              {created.key}
            </Link>{' '}
            was created.
          </Notice>
        )}
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-muted-foreground">Project</span>
          <FieldMenu
            name="Project"
            value={chosenKey}
            text={project?.name ?? 'none chosen'}
            options={projects.map((one) => ({
              value: one.key,
              text: one.name,
              content: (
                <>
                  <span className="min-w-0 flex-1 truncate">{one.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">{one.key}</span>
                </>
              ),
            }))}
            look="field"
            invalid={projectMessage !== null}
            onChange={setChosenKey}
          >
            {project === undefined ? (
              <span className="text-muted-foreground">Choose a project</span>
            ) : (
              <>
                <span className="truncate">{project.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{project.key}</span>
              </>
            )}
          </FieldMenu>
          {projectMessage !== null && (
            <p role="alert" className="text-xs text-danger">
              {projectMessage}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={TITLE_ID}>Title</Label>
          <Input
            ref={titleBox}
            id={TITLE_ID}
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            aria-invalid={titleMessage !== null}
            aria-describedby={titleMessage !== null ? 'issue-title-error' : undefined}
            onChange={(event) => setTitle(event.target.value)}
          />
          {titleMessage !== null && (
            <p id="issue-title-error" className="text-xs text-danger">
              {titleMessage}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="issue-description">Description</Label>
          <MarkdownEditor
            id="issue-description"
            rows={6}
            value={description}
            aria-invalid={textMessage !== null}
            aria-describedby={textMessage !== null ? 'issue-description-error' : undefined}
            onChange={setDescription}
            onSubmit={submit}
          />
          {textMessage !== null && (
            <p id="issue-description-error" className="text-xs text-danger">
              {textMessage}
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">Status</span>
            {status !== undefined && <StatusField status={status} statuses={statuses} look="field" onChange={setStatusId} />}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">Priority</span>
            <PriorityField priority={priority} look="field" onChange={setPriority} />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">Assignee</span>
            <AssigneeField
              assignee={
                assignee === undefined
                  ? null
                  : { id: assignee.userId, name: assignee.displayName, avatarUrl: assignee.avatarUrl }
              }
              members={members}
              meId={meId}
              look="field"
              onChange={setAssigneeId}
            />
          </div>
        </div>
        {create.error !== null && <Notice tone="danger">{creationFailure(create.error)}</Notice>}
      </DialogBody>
      <DialogFooter>
        <span className="mr-auto flex items-center gap-2">
          <Checkbox id="create-another" checked={another} onCheckedChange={(checked) => setAnother(checked === true)} />
          <Label htmlFor="create-another" className="text-sm font-normal text-foreground">
            Create another
          </Label>
        </span>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          Create
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Why the form cannot show, or the form once everything it offers is there. */
function Content({ workspace, projectKey, onClose }: { workspace: Workspace; projectKey?: string; onClose: () => void }) {
  const { choices, error, retry } = useIssueChoices(workspace.id)
  if (error !== null) {
    return (
      <DialogBody className="pb-6">
        <Notice
          tone="danger"
          action={
            <Button size="sm" onClick={retry}>
              Try again
            </Button>
          }
        >
          {failureMessage(error, 'Could not load the projects, statuses and members.')}
        </Notice>
      </DialogBody>
    )
  }
  if (choices === undefined) {
    return (
      <DialogBody role="status" aria-label="Loading" className="flex flex-col gap-4 pb-6">
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
        <Skeleton className="h-32" />
      </DialogBody>
    )
  }
  if (choices.projects.length > 0) {
    return <IssueForm workspace={workspace} choices={choices} projectKey={projectKey} onClose={onClose} />
  }
  return (
    <>
      <DialogBody>
        <Notice>
          <b>Create a project first.</b> Every issue belongs to a project, and this workspace has no active one.
          {!canManageProjects(workspace.role) && ' Owners and admins can create one.'}
        </Notice>
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose}>Close</Button>
        {canManageProjects(workspace.role) && (
          <Button asChild variant="primary">
            <Link to={`${workspacePath(workspace.key)}/projects`} onClick={onClose}>
              Go to Projects
            </Link>
          </Button>
        )}
      </DialogFooter>
    </>
  )
}

/** The dialog for a new issue. `projectKey` is the project of the page it was opened on; mounted while it is open. */
export function CreateIssueDialog({
  workspace,
  projectKey,
  onClose,
}: {
  workspace: Workspace
  projectKey?: string
  onClose: () => void
}) {
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="md"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          const title = document.getElementById(TITLE_ID)
          if (title === null) return
          event.preventDefault()
          title.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Create issue</DialogTitle>
        </DialogHeader>
        <Content workspace={workspace} projectKey={projectKey} onClose={onClose} />
      </DialogContent>
    </Dialog>
  )
}
