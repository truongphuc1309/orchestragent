import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { AVATAR_TYPES, avatarFileProblem } from '@/features/profile/schemas'
import { AgentAvatar } from '@/shared/components/AgentAvatar'
import { Button } from '@/shared/ui/button'

interface Props {
  /** The agent's current picture on the server (an agent that exists), or null. */
  avatarUrl: string | null
  /** A picture chosen for an agent that is not created yet; shown instead of the server's. */
  pendingFile: File | null
  /** True while a picture is being uploaded or removed. */
  busy: boolean
  /** The reason the last change failed, or null. */
  problem: string | null
  /** Called with a file that passed the size and type checks. */
  onChoose: (file: File) => void
  /** Called when the picture is removed (the pending one, or the one on the server). */
  onRemove: () => void
  /** Called when a chosen file is refused before it is sent, with the reason. */
  onRefuse: (problem: string) => void
}

/**
 * A preview of the chosen file (a data address, so there is nothing to release). It is null until the file is read
 * and while no file is chosen.
 */
function usePreview(file: File | null): string | null {
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => {
    if (file === null) {
      return undefined
    }
    let current = true
    const reader = new FileReader()
    reader.onload = () => {
      if (current && typeof reader.result === 'string') {
        setPreview(reader.result)
      }
    }
    reader.readAsDataURL(file)
    return () => {
      current = false
    }
  }, [file])
  return preview
}

/** The picture of an agent: preview, choose a file, remove. The same checks as the profile photo. */
export function AgentAvatarPicker({ avatarUrl, pendingFile, busy, problem, onChoose, onRemove, onRefuse }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const preview = usePreview(pendingFile)
  const shown = pendingFile === null ? avatarUrl : preview
  const hasPicture = pendingFile !== null || avatarUrl !== null

  const onFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Cleared, so choosing the same file again (after an error) is a change too.
    event.target.value = ''
    if (file === undefined) {
      return
    }
    const fileProblem = avatarFileProblem(file)
    if (fileProblem !== null) {
      onRefuse(fileProblem)
      return
    }
    onChoose(file)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <AgentAvatar avatarUrl={shown} size="lg" className="size-16" />
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? 'Working…' : hasPicture ? 'Change picture' : 'Upload picture'}
            </Button>
            {hasPicture && (
              <Button type="button" variant="ghost" disabled={busy} onClick={onRemove}>
                Remove picture
              </Button>
            )}
          </div>
          <p id="agent-avatar-hint" className="text-sm text-muted-foreground">
            PNG, JPEG or WebP, up to 2 MB.
          </p>
        </div>
        {/* The button opens this input; it is not reachable on its own. */}
        <input
          ref={input}
          type="file"
          accept={AVATAR_TYPES.join(',')}
          aria-label="Picture file"
          aria-describedby="agent-avatar-hint"
          tabIndex={-1}
          className="sr-only"
          onChange={onFileChosen}
        />
      </div>
      {problem !== null && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
