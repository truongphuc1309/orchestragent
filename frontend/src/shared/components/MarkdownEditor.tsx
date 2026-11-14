import { Bold, Code, Italic, Link as LinkIcon, List, ListOrdered, Quote, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { applyFormat, type Format } from '@/shared/lib/markdownFormat'
import { applyMention, findMentionQuery, suggestMentions } from '@/shared/lib/mention'
import { cn } from '@/shared/lib/utils'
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
  /**
   * Names that can be mentioned. When given, typing "@" offers them (an agent named here starts work when a comment
   * mentions it); when absent the box offers nothing.
   */
  mentionNames?: readonly string[]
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
  mentionNames,
}: Props) {
  const [tab, setTab] = useState('write')
  const listId = useId()
  const [caret, setCaret] = useState(0)
  const [highlight, setHighlight] = useState(0)
  // The "@" the person closed the list for with Escape; the list stays shut until they start another mention.
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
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

  const mention = mentionNames === undefined ? null : findMentionQuery(value, caret)
  const suggestions =
    mention !== null && mentionNames !== undefined && mention.start !== dismissedAt
      ? suggestMentions(mentionNames, mention.query)
      : []
  const listOpen = suggestions.length > 0
  const active = Math.min(highlight, Math.max(0, suggestions.length - 1))

  const choose = (name: string) => {
    if (mention === null) {
      return
    }
    const edit = applyMention(value, mention, caret, name)
    nextSelection.current = { start: edit.caret, end: edit.caret }
    setCaret(edit.caret)
    setHighlight(0)
    onChange(edit.value)
  }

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
      <TabsContent value="write" className="relative">
        <Textarea
          ref={box}
          id={id}
          aria-label={ariaLabel}
          aria-invalid={invalid}
          aria-autocomplete={mentionNames === undefined ? undefined : 'list'}
          aria-controls={listOpen ? listId : undefined}
          aria-activedescendant={listOpen ? `${listId}-${active}` : undefined}
          autoFocus={autoFocus}
          rows={rows}
          placeholder={placeholder}
          value={value}
          className="rounded-t-none"
          onChange={(event) => {
            setCaret(event.target.selectionStart)
            setHighlight(0)
            setDismissedAt(null)
            onChange(event.target.value)
          }}
          onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
          onBlur={onBlur}
          onKeyDown={(event) => {
            if (listOpen && !event.ctrlKey && !event.metaKey) {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                const step = event.key === 'ArrowDown' ? 1 : suggestions.length - 1
                setHighlight((active + step) % suggestions.length)
                return
              }
              if (event.key === 'Enter' || event.key === 'Tab') {
                event.preventDefault()
                choose(suggestions[active] ?? '')
                return
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                setDismissedAt(mention?.start ?? null)
                return
              }
            }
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
        {listOpen && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Agents to mention"
            className="absolute top-full left-0 z-20 mt-1 flex min-w-48 flex-col rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-overlay"
          >
            {suggestions.map((name, index) => (
              <li
                key={name}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={cn(
                  'cursor-pointer rounded-sm px-2 py-1',
                  index === active ? 'bg-selected text-selected-foreground' : 'hover:bg-accent',
                )}
                // The press must not take the focus from the text box, or the caret position is lost.
                onMouseDown={(event) => {
                  event.preventDefault()
                  choose(name)
                }}
              >
                @{name}
              </li>
            ))}
          </ul>
        )}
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
