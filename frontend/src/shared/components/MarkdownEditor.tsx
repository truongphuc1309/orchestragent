import { Bold, Code, Italic, Link as LinkIcon, List, ListOrdered, Quote, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { applyFormat, type Format } from '@/shared/lib/markdownFormat'
import { Button } from '@/shared/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { Textarea } from '@/shared/ui/textarea'
import { Markdown } from './Markdown'

const TOOLS: { format: Format; label: string; icon: LucideIcon }[] = [
  { format: 'bold', label: 'Bold', icon: Bold },
  { format: 'italic', label: 'Italic', icon: Italic },
  { format: 'code', label: 'Code', icon: Code },
  { format: 'link', label: 'Link', icon: LinkIcon },
  { format: 'bullets', label: 'Bulleted list', icon: List },
  { format: 'numbers', label: 'Numbered list', icon: ListOrdered },
  { format: 'quote', label: 'Quote', icon: Quote },
]

/** Ctrl or Cmd plus a letter, for the formats people know from other editors. */
const SHORTCUTS: Record<string, Format> = { b: 'bold', i: 'italic', k: 'link' }

interface Props {
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  /** The ID of the text box, so a label can point at it. */
  id?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  rows?: number
  placeholder?: string
  autoFocus?: boolean
  /** Called on Ctrl or Cmd + Enter. */
  onSubmit?: () => void
}

/**
 * A text box for markdown: a Write tab (the plain text, with buttons and shortcuts for the common formats) and a
 * Preview tab that shows the text the way it will look. The value stays plain markdown text.
 */
export function MarkdownEditor({
  value,
  onChange,
  onBlur,
  id,
  'aria-label': ariaLabel,
  'aria-invalid': invalid,
  rows = 5,
  placeholder,
  autoFocus,
  onSubmit,
}: Props) {
  const [tab, setTab] = useState('write')
  const box = useRef<HTMLTextAreaElement>(null)
  // Where the selection goes once React has put the new text in the box.
  const nextSelection = useRef<{ start: number; end: number } | null>(null)

  useEffect(() => {
    const selection = nextSelection.current
    if (selection !== null && box.current !== null) {
      nextSelection.current = null
      box.current.focus()
      box.current.setSelectionRange(selection.start, selection.end)
    }
  }, [value])

  const format = (kind: Format) => {
    const element = box.current
    if (element === null) {
      return
    }
    const edit = applyFormat(value, element.selectionStart, element.selectionEnd, kind)
    nextSelection.current = { start: edit.start, end: edit.end }
    onChange(edit.value)
  }

  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-0">
      <div className="flex items-center justify-between gap-2 rounded-t-md border border-b-0 bg-muted px-1">
        <TabsList variant="line" aria-label="Editor mode">
          <TabsTrigger value="write">Write</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>
        {tab === 'write' && (
          <div role="toolbar" aria-label="Formatting" className="flex items-center">
            {TOOLS.map(({ format: kind, label, icon: Icon }) => (
              <Button
                key={kind}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                title={label}
                onClick={() => format(kind)}
              >
                <Icon />
              </Button>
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
          autoFocus={autoFocus}
          rows={rows}
          placeholder={placeholder}
          value={value}
          className="rounded-t-none"
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          onKeyDown={(event) => {
            if (!(event.ctrlKey || event.metaKey)) {
              return
            }
            if (event.key === 'Enter' && onSubmit !== undefined) {
              event.preventDefault()
              onSubmit()
              return
            }
            const shortcut = SHORTCUTS[event.key.toLowerCase()]
            if (shortcut !== undefined) {
              event.preventDefault()
              format(shortcut)
            }
          }}
        />
      </TabsContent>
      <TabsContent value="preview">
        <div className="min-h-24 rounded-b-md border p-2 text-sm">
          {value.trim() === '' ? (
            <p className="m-0 text-muted-foreground">Nothing to preview</p>
          ) : (
            <Markdown>{value}</Markdown>
          )}
        </div>
      </TabsContent>
    </Tabs>
  )
}
