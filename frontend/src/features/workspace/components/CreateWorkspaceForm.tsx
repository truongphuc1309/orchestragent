import { useState, type FormEvent, type ReactNode } from 'react'
import { isApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { useCreateWorkspace } from '../hooks'
import { cleanKeyInput, isValidKey, suggestKey } from '../key'
import { failureMessage, workspaceNameError } from '../messages'
import type { Workspace } from '../schemas'

/**
 * Name and key of a new workspace (onboarding and the switcher's dialog). The key follows the name until the person
 * edits it. `extra` goes beside the submit button (Back, Cancel).
 */
export function CreateWorkspaceForm({ onCreated, extra }: { onCreated: (workspace: Workspace) => void; extra?: ReactNode }) {
  const create = useCreateWorkspace()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [keyTouched, setKeyTouched] = useState(false)
  const [tried, setTried] = useState(false)

  const nameMessage = tried ? workspaceNameError(name) : null
  const keyTaken = isApiError(create.error, 409, 'workspace.key_taken')
  const keyMessage = tried && !isValidKey(key) ? 'Key must be 2 to 10 capital letters.' : keyTaken ? 'This key is already taken.' : null
  const otherError = create.error !== null && !keyTaken && !isApiError(create.error, 400) ? create.error : null
  const serverFieldError = isApiError(create.error, 400) ? (create.error.detail ?? 'Check the name and the key.') : null

  function submit(event: FormEvent) {
    event.preventDefault()
    setTried(true)
    if (workspaceNameError(name) !== null || !isValidKey(key)) return
    create.mutate({ name: name.trim(), key }, { onSuccess: (workspace) => onCreated(workspace) })
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor="workspace-name">Workspace name</Label>
        <Input
          id="workspace-name"
          value={name}
          placeholder="Acme"
          maxLength={100}
          aria-invalid={nameMessage !== null}
          aria-describedby={nameMessage !== null ? 'workspace-name-error' : undefined}
          onChange={(event) => {
            setName(event.target.value)
            if (!keyTouched) setKey(suggestKey(event.target.value))
          }}
        />
        {nameMessage !== null && (
          <p id="workspace-name-error" className="text-xs text-danger">
            {nameMessage}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="workspace-key">Workspace key</Label>
        <Input
          id="workspace-key"
          value={key}
          placeholder="ACME"
          className="font-mono uppercase"
          aria-invalid={keyMessage !== null}
          aria-describedby={keyMessage !== null ? 'workspace-key-error workspace-key-hint' : 'workspace-key-hint'}
          onChange={(event) => {
            setKey(cleanKeyInput(event.target.value))
            setKeyTouched(true)
            if (keyTaken) create.reset()
          }}
        />
        {keyMessage !== null && (
          <p id="workspace-key-error" className="text-xs text-danger">
            {keyMessage}
          </p>
        )}
        <p id="workspace-key-hint" className="text-xs text-muted-foreground">
          Short name in the workspace address: {window.location.host}/w/{key === '' ? 'acme' : key.toLowerCase()}. 2 to
          10 letters; it cannot be changed later. Issue IDs come from each project’s own key.
        </p>
      </div>
      {serverFieldError !== null && <Notice tone="danger">{serverFieldError}</Notice>}
      {otherError !== null && (
        <Notice tone="danger">{failureMessage(otherError, 'Could not create the workspace. Try again.')}</Notice>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" loading={create.isPending}>
          Create workspace
        </Button>
        {extra}
      </div>
    </form>
  )
}
