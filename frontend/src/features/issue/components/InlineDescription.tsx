import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Markdown } from '@/shared/components/Markdown'
import { MarkdownEditor } from '@/shared/components/MarkdownEditor'
import { Button } from '@/shared/ui/button'
import { MAX_DESCRIPTION } from '../schemas'

interface Props {
  description: string
  saving: boolean
  onSave: (description: string) => void
}

/**
 * The issue description, written in markdown: click it (or the pencil) to edit, then Save or Cancel. Links inside
 * the text still open; a click on one does not start editing.
 */
export function InlineDescription({ description, saving, onSave }: Props) {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft === null) {
    if (description === '') {
      return (
        <button
          type="button"
          onClick={() => setDraft(description)}
          aria-label="Edit description"
          className="w-full rounded-md px-2 py-1.5 text-left hover:bg-accent"
        >
          <span className="text-muted-foreground">Add a description…</span>
        </button>
      )
    }
    return (
      <div
        className="group relative cursor-text rounded-md px-2 py-1.5 hover:bg-accent"
        // The pencil is the keyboard way in; a click on the text works for the mouse, except on a link or when the
        // person is selecting text to copy it.
        onClick={(event) => {
          const onLink = event.target instanceof Element && event.target.closest('a') !== null
          if (!onLink && window.getSelection()?.toString() === '') {
            setDraft(description)
          }
        }}
      >
        <Markdown>{description}</Markdown>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Edit description"
          className="absolute top-1 right-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
          onClick={() => setDraft(description)}
        >
          <Pencil />
        </Button>
      </div>
    )
  }

  const tooLong = draft.length > MAX_DESCRIPTION
  return (
    <div className="flex flex-col gap-2">
      <MarkdownEditor
        autoFocus
        aria-label="Description"
        aria-invalid={tooLong}
        rows={6}
        value={draft}
        onChange={setDraft}
      />
      {tooLong && (
        <p role="alert" className="text-sm text-destructive">
          Use at most {MAX_DESCRIPTION} characters
        </p>
      )}
      <div className="flex gap-2">
        <Button
          disabled={saving || tooLong}
          onClick={() => {
            if (draft.trim() !== description) {
              onSave(draft)
            }
            setDraft(null)
          }}
        >
          Save
        </Button>
        <Button variant="ghost" onClick={() => setDraft(null)}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
