import { Pencil } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { TITLE_MAX_LENGTH, titleError } from '../rules'

/**
 * The title of an issue with a pencil that turns it into a text box: Enter or leaving the box saves, Escape keeps the old
 * title. When it cannot be saved the box stays open with what was typed.
 */
export function EditableTitle({
  issueKey,
  title,
  large = false,
  readOnly = false,
  onSave,
  children,
}: {
  issueKey: string
  title: string
  /** The heading of the issue page, not a row of a list. */
  large?: boolean
  readOnly?: boolean
  /** Answers whether the title was saved. */
  onSave: (title: string) => Promise<boolean>
  /** The title as it is shown: a link in a list, a heading on the page. */
  children: ReactNode
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  // The text the server refused: leaving the box then gives up instead of sending it again.
  const refused = useRef<string | null>(null)
  // The box had the keyboard focus when it closed (Enter, Escape): the pencil gets it once it is there again.
  const returnFocus = useRef(false)

  function close() {
    returnFocus.current = box.current !== null && box.current === document.activeElement
    refused.current = null
    setDraft(null)
  }

  async function save(text: string) {
    if (saving) return
    const next = text.trim()
    if (next === title) return close()
    if (titleError(next) !== null) return
    setSaving(true)
    const saved = await onSave(next)
    setSaving(false)
    if (saved) close()
    else refused.current = text
  }

  if (draft === null) {
    return (
      <span className="group/title flex max-w-full min-w-0 items-center gap-1">
        {children}
        {!readOnly && (
          <Button
            ref={(button) => {
              if (button === null || !returnFocus.current) return
              returnFocus.current = false
              button.focus()
            }}
            variant="subtle"
            size="icon-sm"
            title="Edit title"
            aria-label={`Edit the title of ${issueKey}`}
            // Hidden by opacity only: it can still be reached with the keyboard, and touch screens always show it.
            className="opacity-0 group-hover/title:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
            onClick={() => setDraft(title)}
          >
            <Pencil aria-hidden="true" />
          </Button>
        )}
      </span>
    )
  }
  const error = titleError(draft)
  return (
    <span className="flex w-full min-w-0 flex-col gap-1">
      <Input
        ref={box}
        autoFocus
        aria-label={`Title of ${issueKey}`}
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : `title-error-${issueKey}`}
        aria-busy={saving || undefined}
        readOnly={saving}
        fieldSize={large ? 'lg' : 'default'}
        className={cn(large && 'text-2xl font-semibold')}
        maxLength={TITLE_MAX_LENGTH}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            void save(draft)
          }
          if (event.key === 'Escape' && !saving) close()
        }}
        onBlur={() => {
          // An empty title is not saved, and neither is one that was just refused.
          if (draft === refused.current || titleError(draft) !== null) close()
          else void save(draft)
        }}
      />
      {error !== null && (
        <span id={`title-error-${issueKey}`} className="text-xs text-danger">
          {error}
        </span>
      )}
    </span>
  )
}
