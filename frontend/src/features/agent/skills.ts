export const MAX_SKILL_CONTENT = 50_000
export const MAX_SKILLS = 20
export const MAX_SKILL_NAME = 64
export const MAX_SKILL_DESCRIPTION = 1024
/** The largest file the editor reads. The server's limit is on characters; this keeps a huge file out of memory. */
export const MAX_SKILL_FILE_BYTES = 50 * 1024

/** What a new skill starts with: the SKILL.md layout agents understand. */
export const SKILL_TEMPLATE = `---
name: my-skill
description: Say what the skill does and when the agent should use it.
---

# My skill

Write the steps the agent should follow here.
`

export type ParsedSkill = { ok: true; name: string; description: string } | { ok: false; problem: string }

const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

/**
 * A light check of a SKILL.md for instant feedback, with the same rules as the server (which has the last word): the
 * text starts with a "---" line, the front matter has a `name` (lowercase letters, digits and single hyphens, at most
 * 64 characters) and a `description` (1 to 1024 characters), and a closing "---" ends it.
 */
export function parseSkill(content: string): ParsedSkill {
  if (content.length > MAX_SKILL_CONTENT) {
    return { ok: false, problem: `A skill can have at most ${MAX_SKILL_CONTENT} characters.` }
  }
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  if (lines[0]?.trim() !== '---') {
    return { ok: false, problem: 'Start the skill with a --- line, then name and description, then another --- line.' }
  }
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
  if (end === -1) {
    return { ok: false, problem: 'The front matter needs a closing --- line.' }
  }
  const fields = new Map<string, string>()
  const block = lines.slice(1, end)
  for (let index = 0; index < block.length; index++) {
    const match = KEY_LINE.exec(block[index] ?? '')
    if (match === null || match[1] === undefined || match[2] === undefined) {
      continue
    }
    const continuation: string[] = []
    while (index + 1 < block.length && isContinuation(block[index + 1] ?? '')) {
      index += 1
      continuation.push((block[index] ?? '').trim())
    }
    fields.set(match[1], scalar(match[2].trim(), continuation))
  }
  const name = fields.get('name')
  if (name === undefined || name === '') {
    return { ok: false, problem: 'Add a name: line, for example name: code-review.' }
  }
  if (name.length > MAX_SKILL_NAME || !NAME_PATTERN.test(name)) {
    return {
      ok: false,
      problem: `The name must use lowercase letters, digits and single hyphens, at most ${MAX_SKILL_NAME} characters.`,
    }
  }
  const description = fields.get('description')
  if (description === undefined || description === '') {
    return { ok: false, problem: 'Add a description: line that says what the skill does.' }
  }
  if (description.length > MAX_SKILL_DESCRIPTION) {
    return { ok: false, problem: `The description can have at most ${MAX_SKILL_DESCRIPTION} characters.` }
  }
  return { ok: true, name, description }
}

const KEY_LINE = /^([A-Za-z][A-Za-z0-9_-]*):[ \t]*(.*)$/
const BLOCK_SCALAR = /^[>|][+-]?$/

/** An indented line (or a blank one) goes on with the value above it, as in YAML. */
function isContinuation(line: string): boolean {
  return line.trim() === '' || line.startsWith(' ') || line.startsWith('\t')
}

/** A plain or quoted value, or a block (">" folds its lines into one, "|" keeps them), as the server reads it. */
function scalar(first: string, continuation: string[]): string {
  const more = [...continuation]
  while (more.length > 0 && more[more.length - 1] === '') {
    more.pop()
  }
  if (BLOCK_SCALAR.test(first)) {
    return (first.startsWith('|') ? more.join('\n') : more.join(' ')).trim()
  }
  return unquote((more.length === 0 ? first : `${first} ${more.join(' ')}`).trim())
}

function unquote(value: string): string {
  const first = value[0]
  if (value.length >= 2 && (first === '"' || first === "'") && value.endsWith(first)) {
    return value.slice(1, -1)
  }
  return value
}

/** Why the file cannot be read into the editor, or null when it can. */
export function skillFileProblem(file: File): string | null {
  if (!/\.(md|markdown)$/i.test(file.name) && file.type !== 'text/markdown') {
    return 'Choose a Markdown file (.md).'
  }
  if (file.size > MAX_SKILL_FILE_BYTES) {
    return 'The file must be at most 50 KB.'
  }
  return null
}

/** The text of a file (File.text() is missing in some environments). */
export function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'))
    reader.readAsText(file)
  })
}
