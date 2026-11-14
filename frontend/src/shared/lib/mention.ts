/** The longest an agent name can be (the server's limit), so the search for an "@" never runs far back. */
const MAX_NAME = 60
const MAX_SUGGESTIONS = 6

/** An "@" the caret is just behind, with what was typed after it. {@code start} is where the "@" is. */
export interface MentionQuery {
  start: number
  query: string
}

function isWordCharacter(character: string): boolean {
  return /[\p{L}\p{N}_]/u.test(character)
}

/**
 * Finds the mention being typed at {@code caret}: an "@" that starts a word on the same line, then the text up to
 * the caret. Agent names may hold spaces, so the query may too. Returns null when the caret is not in a mention
 * ({@code a@b} is an address, not a mention).
 */
export function findMentionQuery(value: string, caret: number): MentionQuery | null {
  const earliest = Math.max(0, caret - MAX_NAME - 1)
  for (let index = caret - 1; index >= earliest; index -= 1) {
    const character = value.charAt(index)
    if (character === '\n') {
      return null
    }
    if (character === '@') {
      if (index > 0 && isWordCharacter(value.charAt(index - 1))) {
        return null
      }
      return { start: index, query: value.slice(index + 1, caret) }
    }
  }
  return null
}

/** The names that match what was typed: those starting with it first, then those containing it. */
export function suggestMentions(names: readonly string[], query: string): string[] {
  const wanted = query.toLowerCase()
  const starting = names.filter((name) => name.toLowerCase().startsWith(wanted))
  const containing = names.filter((name) => !name.toLowerCase().startsWith(wanted) && name.toLowerCase().includes(wanted))
  return [...starting, ...containing].slice(0, MAX_SUGGESTIONS)
}

/** The text after {@code name} replaces the typed mention, and where the caret goes (after a space). */
export function applyMention(
  value: string,
  mention: MentionQuery,
  caret: number,
  name: string,
): { value: string; caret: number } {
  const inserted = `@${name} `
  return { value: value.slice(0, mention.start) + inserted + value.slice(caret), caret: mention.start + inserted.length }
}
