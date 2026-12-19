import {
  Bold,
  Code,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { applyFormat, type Format } from '@/shared/lib/markdownFormat'
import { Button } from '@/shared/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { Textarea } from '@/shared/ui/textarea'
import { Markdown } from './Markdown'

const TOOLS: { format: Format; label: string; icon: LucideIcon }[][] = [
  [
    { format: 'bold', label: 'Bold', icon: Bold },
    { format: 'italic', label: 'Italic', icon: Italic },
    { format: 'code', label: 'Code', icon: Code },
    { format: 'link', label: 'Link', icon: Link2 },
    { format: 'quote', label: 'Quote', icon: Quote },
  ],
  [
    { format: 'bullets', label: 'Bulleted list', icon: List },
    { format: 'numbers', label: 'Numbered list', icon: ListOrdered },
    { format: 'tasks', label: 'Task list', icon: ListChecks },
  ],
]

/** Ctrl or Cmd plus a letter, for the formats people know from other editors. */
const SHORTCUTS = new Map<string, Format>([
  ['b', 'bold'],
  ['i', 'italic'],
  ['k', 'link'],
])

/**
 * A text box for formatted text: a Write tab (the plain Markdown, with buttons and keys for the common formats) and a Preview
 * tab that shows the text the way readers will see it. The value stays plain text.
 */
export function MarkdownEditor({
  value,
  onChange,
  id,
  'aria-label': ariaLabel,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
  rows = 5,
  placeholder,
  autoFocus,
  disabled = false,
  onSubmit,
}: {
  value: string
  onChange: (value: string) => void
  /** The ID of the text box, so a label can point at it. */
  id?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  rows?: number
  placeholder?: string
  autoFocus?: boolean
  disabled?: boolean
  /** Called on Ctrl or Cmd with Enter. */
  onSubmit?: () => void
}) {
  const [tab, setTab] = useState('write')
  const box = useRef<HTMLTextAreaElement>(null)
  // Where the selection goes once React has put the new text in the box.
  const nextSelection = useRef<{ start: number; end: number } | null>(null)

  useEffect(() => {
    const selection = nextSelection.current
    if (selection === null || box.current === null) return
    nextSelection.current = null
    box.current.focus()
    box.current.setSelectionRange(selection.start, selection.end)
  }, [value])

  function format(kind: Format) {
    if (box.current === null) return
    const edit = applyFormat(value, box.current.selectionStart, box.current.selectionEnd, kind)
    nextSelection.current = { start: edit.start, end: edit.end }
    onChange(edit.value)
  }

  function pressed(event: KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
    if (event.key === 'Enter' && onSubmit !== undefined) {
      event.preventDefault()
      onSubmit()
      return
    }
    const shortcut = SHORTCUTS.get(event.key.toLowerCase())
    if (shortcut === undefined) return
    event.preventDefault()
    format(shortcut)
  }

  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-0 rounded-sm border border-input bg-background">
      <div className="flex flex-wrap items-center gap-0.5 border-b px-2 py-1">
        <TabsList aria-label="Editor" className="mr-3 gap-3 border-b-0">
          <TabsTrigger value="write" className="py-0.5">
            Write
          </TabsTrigger>
          <TabsTrigger value="preview" className="py-0.5">
            Preview
          </TabsTrigger>
        </TabsList>
        {tab === 'write' && (
          <div role="group" aria-label="Formatting" className="flex items-center gap-0.5">
            {TOOLS.map((group, index) => (
              <span key={group[0]?.label} className="flex items-center gap-0.5">
                {index > 0 && <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />}
                {group.map(({ format: kind, label, icon: Icon }) => (
                  <Button
                    key={kind}
                    type="button"
                    variant="subtle"
                    size="icon-sm"
                    aria-label={label}
                    title={label}
                    disabled={disabled}
                    onClick={() => format(kind)}
                  >
                    <Icon aria-hidden="true" />
                  </Button>
                ))}
              </span>
            ))}
          </div>
        )}
      </div>
      <TabsContent value="write">
        <Textarea
          ref={box}
          id={id}
          aria-label={ariaLabel}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          autoFocus={autoFocus}
          disabled={disabled}
          rows={rows}
          placeholder={placeholder}
          value={value}
          className="resize-y border-0"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={pressed}
        />
      </TabsContent>
      <TabsContent value="preview" className="min-h-[84px] p-2 text-sm">
        {value.trim() === '' ? <p className="text-muted-foreground">Nothing to preview</p> : <Markdown>{value}</Markdown>}
      </TabsContent>
    </Tabs>
  )
}
