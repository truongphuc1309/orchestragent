/** The buttons of the markdown editor and what each one does to the text. */
export type Format = 'bold' | 'italic' | 'code' | 'link' | 'quote' | 'bullets' | 'numbers' | 'tasks'

/** The text after a change, and what is selected in it. */
export type Edit = { value: string; start: number; end: number }

const WRAPPERS: Partial<Record<Format, string>> = { bold: '**', italic: '_', code: '`' }
const LINE_PREFIXES: Partial<Record<Format, RegExp>> = {
  bullets: /^[-*+] (?!\[[ xX]\] )/,
  numbers: /^\d+\. /,
  tasks: /^[-*+] \[[ xX]\] /,
  quote: /^> ?/,
}

/** What a line of the format starts with; `number` counts the lines of a numbered list. */
function prefixOf(format: Format, number: number): string {
  if (format === 'numbers') return `${number}. `
  if (format === 'tasks') return '- [ ] '
  return format === 'bullets' ? '- ' : '> '
}

/**
 * Applies a format to the selection `start` to `end` (equal when nothing is selected). Pressing the
 * same format again on text that already has it takes it off.
 */
export function applyFormat(value: string, start: number, end: number, format: Format): Edit {
  const marker = WRAPPERS[format]
  if (marker !== undefined) {
    return wrap(value, start, end, marker, format === 'code')
  }
  if (format === 'link') {
    return link(value, start, end)
  }
  return prefixLines(value, start, end, format)
}

function wrap(value: string, start: number, end: number, marker: string, mayFence: boolean): Edit {
  const selected = value.slice(start, end)
  if (mayFence && selected.includes('\n')) {
    return fence(value, start, end, selected)
  }
  const before = value.slice(0, start)
  const after = value.slice(end)
  // Already wrapped around the selection: take the markers off.
  if (before.endsWith(marker) && after.startsWith(marker)) {
    return {
      value: before.slice(0, before.length - marker.length) + selected + after.slice(marker.length),
      start: start - marker.length,
      end: end - marker.length,
    }
  }
  // The selection includes the markers themselves: take them off too.
  if (selected.length >= marker.length * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(marker.length, selected.length - marker.length)
    return { value: before + inner + after, start, end: start + inner.length }
  }
  return {
    value: before + marker + selected + marker + after,
    start: start + marker.length,
    end: end + marker.length,
  }
}

function fence(value: string, start: number, end: number, selected: string): Edit {
  const before = value.slice(0, start)
  const after = value.slice(end)
  const opening = before === '' || before.endsWith('\n') ? '```\n' : '\n```\n'
  const closing = after === '' || after.startsWith('\n') ? '\n```' : '\n```\n'
  const text = opening + selected + closing
  return { value: before + text + after, start: start + opening.length, end: start + opening.length + selected.length }
}

const URL_START = /^https?:\/\/\S+$/

function link(value: string, start: number, end: number): Edit {
  const selected = value.slice(start, end)
  const before = value.slice(0, start)
  const after = value.slice(end)
  if (URL_START.test(selected)) {
    // A pasted address becomes the target; the person types the words.
    const text = 'link text'
    return { value: `${before}[${text}](${selected})${after}`, start: start + 1, end: start + 1 + text.length }
  }
  const text = selected === '' ? 'link text' : selected
  const url = 'https://'
  const urlStart = start + text.length + 3
  return { value: `${before}[${text}](${url})${after}`, start: urlStart, end: urlStart + url.length }
}

function prefixLines(value: string, start: number, end: number, format: Format): Edit {
  const pattern = LINE_PREFIXES[format]
  if (pattern === undefined) {
    return { value, start, end }
  }
  // A selection that ends right after a line break does not include the next line.
  const lastChar = end > start && value[end - 1] === '\n' ? end - 1 : end
  const blockStart = value.lastIndexOf('\n', start - 1) + 1
  const lineEnd = value.indexOf('\n', lastChar)
  const blockEnd = lineEnd === -1 ? value.length : lineEnd
  const lines = value.slice(blockStart, blockEnd).split('\n')

  const filled = lines.filter((line) => line.trim() !== '')
  const allHave = filled.length > 0 && filled.every((line) => pattern.test(line))
  let number = 0
  const changed = lines.map((line) => {
    if (allHave) {
      return line.replace(pattern, '')
    }
    if (line.trim() === '') {
      return line
    }
    number += 1
    // A line of another list kind is turned into this kind instead of getting two prefixes.
    const bare = line.replace(/^(?:[-*+] (?:\[[ xX]\] )?|\d+\. |> ?)/, '')
    return `${prefixOf(format, number)}${bare}`
  })

  const text = changed.join('\n')
  const next = value.slice(0, blockStart) + text + value.slice(blockEnd)
  if (start === end) {
    // Nothing selected: the cursor keeps its place in the line.
    const delta = changed[0] === undefined ? 0 : changed[0].length - (lines[0]?.length ?? 0)
    const cursor = Math.max(blockStart, start + delta)
    return { value: next, start: cursor, end: cursor }
  }
  return { value: next, start: blockStart, end: blockStart + text.length }
}
