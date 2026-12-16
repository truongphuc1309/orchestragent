import { Upload } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { toast } from 'sonner'
import type { Me } from '@/features/auth'
import { ApiError } from '@/shared/api/errors'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { Button } from '@/shared/ui/button'
import { useRemoveAvatar, useUploadAvatar } from '../hooks'
import { PICTURE_TYPES, pictureError } from '../rules'
import { AvatarCropDialog } from './AvatarCropDialog'

/** The server's reason when it refused the picture itself, else what to do about a failure. */
function uploadError(error: Error): string {
  if (error instanceof ApiError && error.detail !== null && error.code?.startsWith('avatar.')) return error.detail
  return 'Could not save your picture. Try again in a moment.'
}

/** The signed-in person's picture: choose a file, position it, saved at once; or back to the letters. */
export function AvatarField({ me }: { me: Me }) {
  const input = useRef<HTMLInputElement>(null)
  const changeButton = useRef<HTMLButtonElement>(null)
  const [chosenUrl, setChosenUrl] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const upload = useUploadAvatar()
  const remove = useRemoveAvatar()

  useEffect(() => {
    if (chosenUrl === null) return
    return () => URL.revokeObjectURL(chosenUrl)
  }, [chosenUrl])

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Without this, choosing the same file again would not count as a change.
    event.target.value = ''
    if (file === undefined) return
    const error = pictureError(file)
    setFileError(error)
    if (error !== null) return
    upload.reset()
    setChosenUrl(URL.createObjectURL(file))
  }

  function save(picture: Blob) {
    upload.mutate(picture, {
      onSuccess: () => {
        setChosenUrl(null)
        toast.success('Avatar updated')
      },
    })
  }

  function removePicture() {
    setFileError(null)
    remove.mutate(undefined, {
      onSuccess: () => {
        // "Remove" goes away with the picture: keep the keyboard's place.
        changeButton.current?.focus()
        toast.success('Avatar removed')
      },
      onError: () => toast.error('Could not remove your picture. Try again in a moment.'),
    })
  }

  return (
    <div className="flex items-center gap-4">
      <UserAvatar name={me.displayName} imageUrl={me.avatarUrl} size={80} />
      <div className="flex min-w-0 flex-col items-start gap-2">
        <span className="font-semibold">Avatar</span>
        <div className="flex gap-2">
          <Button ref={changeButton} onClick={() => input.current?.click()}>
            <Upload aria-hidden="true" />
            Change
          </Button>
          {me.avatarUrl !== null && (
            <Button variant="subtle" loading={remove.isPending} onClick={removePicture}>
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
      </div>
      {chosenUrl !== null && (
        <AvatarCropDialog
          pictureUrl={chosenUrl}
          saving={upload.isPending}
          error={upload.error === null ? null : uploadError(upload.error)}
          onSave={save}
          onClose={() => setChosenUrl(null)}
          returnFocusTo={changeButton}
        />
      )}
    </div>
  )
}
