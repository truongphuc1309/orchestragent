import { Paperclip, X } from 'lucide-react'
import { useRef, type ChangeEvent } from 'react'
import { formatBytes } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { MAX_FILE_BYTES, MAX_PER_COMMENT } from '../attachments'
import type { StagedFiles } from '../useStagedFiles'

/** The "Attach files" button of the comment box, with the files chosen so far. */
export function AttachmentPicker({ staged }: { staged: StagedFiles }) {
  const input = useRef<HTMLInputElement>(null)

  const onChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? [])
    // Cleared, so choosing the same file again (after an error) is a change too.
    event.target.value = ''
    if (chosen.length > 0) {
      staged.add(chosen)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <Paperclip />
          Attach files
        </Button>
        <span id="comment-files-hint" className="text-xs text-muted-foreground">
          Up to {MAX_PER_COMMENT} files, {formatBytes(MAX_FILE_BYTES)} each.
        </span>
        {/* The button opens this input; it is not reachable on its own. */}
        <input
          ref={input}
          type="file"
          multiple
          aria-label="Files to attach"
          aria-describedby="comment-files-hint"
          tabIndex={-1}
          className="sr-only"
          onChange={onChosen}
        />
      </div>
      {staged.problem !== null && (
        <p role="alert" className="text-sm text-destructive">
          {staged.problem}
        </p>
      )}
      {staged.files.length > 0 && (
        <ul aria-label="Files for this comment" className="m-0 flex list-none flex-col gap-1 p-0">
          {staged.files.map((file) => (
            <li key={file.key} className="flex items-center gap-2 text-sm">
              <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 truncate font-medium">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(file.size)}</span>
              {file.state === 'uploading' && <span className="text-xs text-muted-foreground">Uploading…</span>}
              {file.state === 'removing' && <span className="text-xs text-muted-foreground">Removing…</span>}
              {file.state === 'error' && (
                <span role="alert" className="text-xs text-destructive">
                  {file.error}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${file.name}`}
                disabled={file.state === 'uploading' || file.state === 'removing'}
                onClick={() => staged.remove(file.key)}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
