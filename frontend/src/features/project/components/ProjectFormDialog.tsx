import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { cleanKeyInput, isValidKey } from '@/features/workspace'
import { isApiError } from '@/shared/api/errors'
import { failureMessage } from '@/shared/api/failureMessage'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Textarea } from '@/shared/ui/textarea'
import { useCreateProject, useEditProject } from '../hooks'
import { DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH, projectNameError, suggestProjectKey } from '../rules'
import type { Project } from '../schemas'

/** The fields; mounted with the open dialog, so every opening starts fresh. Without `project` it creates one. */
function ProjectForm({ workspaceId, project, onClose }: { workspaceId: string; project?: Project; onClose: () => void }) {
  const create = useCreateProject(workspaceId)
  const edit = useEditProject(workspaceId, project?.key ?? '')
  const sending = project === undefined ? create : edit
  const [name, setName] = useState(project?.name ?? '')
  const [key, setKey] = useState(project?.key ?? '')
  const [keyTouched, setKeyTouched] = useState(false)
  const [description, setDescription] = useState(project?.description ?? '')
  const [tried, setTried] = useState(false)

  const { error } = sending
  const nameRefused = isApiError(error, 400, 'project.invalid_name')
  const keyTaken = isApiError(error, 409, 'project.key_taken')
  const nameMessage = (tried ? projectNameError(name) : null) ?? (nameRefused ? error.detail : null)
  const keyMessage =
    tried && !isValidKey(key) ? 'Key must be 2 to 10 capital letters.' : keyTaken ? 'This key is already taken.' : null
  const otherError = error !== null && !nameRefused && !keyTaken ? error : null

  function submit(event: FormEvent) {
    event.preventDefault()
    setTried(true)
    if (projectNameError(name) !== null || !isValidKey(key)) return
    const values = { name: name.trim(), description: description.trim() }
    const options = {
      onSuccess: () => {
        toast.success(project === undefined ? `${values.name} was created.` : 'Project saved.')
        onClose()
      },
    }
    if (project === undefined) create.mutate({ ...values, key }, options)
    else edit.mutate(values, options)
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="project-name">Name</Label>
          <Input
            id="project-name"
            value={name}
            maxLength={NAME_MAX_LENGTH}
            aria-invalid={nameMessage !== null}
            aria-describedby={nameMessage !== null ? 'project-name-error' : undefined}
            onChange={(event) => {
              setName(event.target.value)
              if (project === undefined && !keyTouched) setKey(suggestProjectKey(event.target.value))
              if (nameRefused) sending.reset()
            }}
          />
          {nameMessage !== null && (
            <p id="project-name-error" className="text-xs text-danger">
              {nameMessage}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="project-key">Key</Label>
          <Input
            id="project-key"
            value={key}
            className="font-mono uppercase"
            disabled={project !== undefined}
            aria-invalid={keyMessage !== null}
            aria-describedby={keyMessage !== null ? 'project-key-error project-key-hint' : 'project-key-hint'}
            onChange={(event) => {
              setKey(cleanKeyInput(event.target.value))
              setKeyTouched(true)
              if (keyTaken) sending.reset()
            }}
          />
          {keyMessage !== null && (
            <p id="project-key-error" className="text-xs text-danger">
              {keyMessage}
            </p>
          )}
          <p id="project-key-hint" className="text-xs text-muted-foreground">
            {project === undefined
              ? 'Key cannot be changed later. 2 to 10 capital letters.'
              : 'The key never changes, so it is safe to quote anywhere.'}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="project-description">Description</Label>
          <Textarea
            id="project-description"
            rows={3}
            value={description}
            maxLength={DESCRIPTION_MAX_LENGTH}
            placeholder="What is this project for?"
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        {otherError !== null && (
          <Notice tone="danger">{failureMessage(otherError, 'Could not save the project. Try again.')}</Notice>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={sending.isPending}>
          {project === undefined ? 'Create project' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/**
 * "New project", or "Edit project" when `project` is given (its key is shown but cannot change). Opened from a menu, which
 * is gone when the dialog closes, it needs `returnFocusTo` to know where the keyboard focus goes then.
 */
export function ProjectFormDialog({
  workspaceId,
  project,
  open,
  onClose,
  returnFocusTo,
}: {
  workspaceId: string
  project?: Project
  open: boolean
  onClose: () => void
  returnFocusTo?: () => HTMLElement | undefined
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          const target = returnFocusTo?.()
          if (target === undefined) return
          event.preventDefault()
          target.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{project === undefined ? 'New project' : 'Edit project'}</DialogTitle>
        </DialogHeader>
        <ProjectForm workspaceId={workspaceId} project={project} onClose={onClose} />
      </DialogContent>
    </Dialog>
  )
}
