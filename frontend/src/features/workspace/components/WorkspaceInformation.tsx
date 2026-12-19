import { Upload } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { toast } from 'sonner'
import { AvatarCropDialog, PICTURE_TYPES, pictureError } from '@/features/profile'
import { ApiError } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { useRemoveWorkspaceAvatar, useRenameWorkspace, useUploadWorkspaceAvatar } from '../hooks'
import { failureMessage, workspaceNameError } from '../messages'
import { canEditWorkspace } from '../permissions'
import type { Workspace } from '../schemas'
import { WorkspaceAvatar } from './WorkspaceAvatar'

function pictureFailure(error: Error): string {
  if (error instanceof ApiError && error.detail !== null && error.code?.startsWith('avatar.')) return error.detail
  return 'Could not save the picture. Try again in a moment.'
}

/**
 * Picture, name and key of a workspace (Settings > Information). Owners and admins edit the name and the picture;
 * members see the same fields read only. The key never changes.
 */
export function WorkspaceInformation({ workspace }: { workspace: Workspace }) {
  const editable = canEditWorkspace(workspace.role)
  const rename = useRenameWorkspace(workspace.id)
  const upload = useUploadWorkspaceAvatar(workspace.id)
  const remove = useRemoveWorkspaceAvatar(workspace.id)
  const input = useRef<HTMLInputElement>(null)
  const changeButton = useRef<HTMLButtonElement>(null)
  const [name, setName] = useState(workspace.name)
  const [nameMessage, setNameMessage] = useState<string | null>(null)
  const [chosenUrl, setChosenUrl] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const address = `${window.location.host}/w/${workspace.key.toLowerCase()}`

  useEffect(() => {
    if (chosenUrl === null) return
    return () => URL.revokeObjectURL(chosenUrl)
  }, [chosenUrl])

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (chosen === undefined) return
    const error = pictureError(chosen)
    setFileError(error)
    if (error !== null) return
    upload.reset()
    setChosenUrl(URL.createObjectURL(chosen))
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const wrong = workspaceNameError(name)
    setNameMessage(wrong)
    if (wrong !== null) return
    rename.mutate(name.trim(), {
      onSuccess: (changed) => {
        setName(changed.name)
        toast.success('Workspace updated')
      },
      onError: (error) => setNameMessage(failureMessage(error, 'Could not save the name. Try again.')),
    })
  }

  return (
    <div className="flex flex-col gap-5 rounded-md border bg-card p-6">
      <div className="flex items-center gap-4">
        <WorkspaceAvatar name={workspace.name} imageUrl={workspace.avatarUrl} size={80} />
        <div className="flex min-w-0 flex-col items-start gap-2">
          <span className="font-semibold">Workspace avatar</span>
          {editable && (
            <>
              <div className="flex gap-2">
                <Button ref={changeButton} onClick={() => input.current?.click()}>
                  <Upload aria-hidden="true" />
                  Change
                </Button>
                {workspace.avatarUrl !== null && (
                  <Button
                    variant="subtle"
                    loading={remove.isPending}
                    onClick={() =>
                      remove.mutate(undefined, {
                        onSuccess: () => {
                          changeButton.current?.focus()
                          toast.success('Picture removed')
                        },
                        onError: () => toast.error('Could not remove the picture. Try again in a moment.'),
                      })
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
              <input
                ref={input}
                type="file"
                aria-label="Choose a picture"
                accept={PICTURE_TYPES.join(',')}
                onChange={choose}
                className="hidden"
              />
              <p className="text-xs text-muted-foreground">PNG, JPG or WebP, up to 2 MB.</p>
              {fileError !== null && (
                <p role="alert" className="text-xs text-danger">
                  {fileError}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      <form noValidate onSubmit={save} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="workspace-info-name">Workspace name</Label>
          <Input
            id="workspace-info-name"
            value={name}
            readOnly={!editable}
            maxLength={100}
            aria-invalid={nameMessage !== null}
            aria-describedby={nameMessage !== null ? 'workspace-info-name-error' : undefined}
            onChange={(event) => {
              setName(event.target.value)
              setNameMessage(null)
            }}
          />
          {nameMessage !== null && (
            <p id="workspace-info-name-error" className="text-xs text-danger">
              {nameMessage}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="workspace-info-key">Workspace key</Label>
          <Input
            id="workspace-info-key"
            value={workspace.key}
            readOnly
            className="font-mono"
            aria-describedby="workspace-info-key-hint"
          />
          <p id="workspace-info-key-hint" className="text-xs text-muted-foreground">
            The key is the workspace address ({address}) and cannot be changed. Issue IDs come from each project’s own
            key.
          </p>
        </div>
        {editable && (
          <div>
            <Button type="submit" variant="primary" loading={rename.isPending} disabled={name.trim() === workspace.name}>
              Save changes
            </Button>
          </div>
        )}
      </form>
      {chosenUrl !== null && (
        <AvatarCropDialog
          pictureUrl={chosenUrl}
          saving={upload.isPending}
          error={upload.error === null ? null : pictureFailure(upload.error)}
          onSave={(picture) =>
            upload.mutate(picture, {
              onSuccess: () => {
                setChosenUrl(null)
                toast.success('Picture updated')
              },
            })
          }
          onClose={() => setChosenUrl(null)}
          returnFocusTo={changeButton}
        />
      )}
    </div>
  )
}
