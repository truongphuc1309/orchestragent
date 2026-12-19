import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Markdown } from '@/shared/components/Markdown'
import { MarkdownEditor } from '@/shared/components/MarkdownEditor'
import { Button } from '@/shared/ui/button'
import { descriptionError } from '../rules'

/** The description as formatted text; the pencil or a click on the text opens the editor. */
export function IssueDescription({
  description,
  readOnly,
  onSave,
}: {
  description: string
  readOnly: boolean
  /** Answers whether it was saved; when not, the editor stays open with the text. */
  onSave: (description: string) => Promise<boolean>
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const error = draft === null ? null : descriptionError(draft)

  async function save() {
    if (draft === null || saving || error !== null) return
    if (draft === description) return setDraft(null)
    setSaving(true)
    const saved = await onSave(draft)
    setSaving(false)
    if (saved) setDraft(null)
  }

  return (
    <section aria-labelledby="description-title" className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h2 id="description-title" className="text-base font-semibold">
          Description
        </h2>
        {!readOnly && draft === null && description !== '' && (
          <Button
            variant="subtle"
            size="icon-sm"
            title="Edit description"
            aria-label="Edit description"
            onClick={() => setDraft(description)}
          >
            <Pencil aria-hidden="true" />
          </Button>
        )}
      </div>
      {draft !== null ? (
        <div className="flex flex-col gap-2">
          <MarkdownEditor
            aria-label="Description"
            autoFocus
            rows={10}
            value={draft}
            disabled={saving}
            aria-invalid={error !== null}
            aria-describedby={error === null ? undefined : 'description-error'}
            onChange={setDraft}
            onSubmit={() => void save()}
          />
          {error !== null && (
            <p id="description-error" className="text-xs text-danger">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="primary" loading={saving} disabled={error !== null} onClick={() => void save()}>
              Save
            </Button>
            <Button disabled={saving} onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : description !== '' ? (
        <div
          className={readOnly ? undefined : 'cursor-text'}
          onClick={(event) => {
            // Not a click on a link, and not the end of selecting text to copy it.
            const onLink = event.target instanceof Element && event.target.closest('a') !== null
            if (readOnly || onLink || window.getSelection()?.isCollapsed === false) return
            setDraft(description)
          }}
        >
          <Markdown>{description}</Markdown>
        </div>
      ) : readOnly ? (
        <p className="text-muted-foreground">No description</p>
      ) : (
        <Button variant="subtle" className="-ml-3 self-start font-normal text-muted-foreground" onClick={() => setDraft('')}>
          Add a description...
        </Button>
      )}
    </section>
  )
}
