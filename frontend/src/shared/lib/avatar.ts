/**
 * Two capital letters from a person's name: the first and last word ("Ana Silva" → "AS"), or the start of a one-word
 * name ("minh" → "MI"). Counts whole characters, so a letter is never cut in half.
 */
export function initials(name: string): string {
  const words = name.normalize('NFC').trim().split(/\s+/)
  const [first = '?', next = ''] = words[0] ?? ''
  const [last = ''] = words.length > 1 ? (words.at(-1) ?? '') : next
  return (first + last).toUpperCase()
}

/** A stable colour slot (0 to 3) for a name, so the same person keeps the same colour everywhere. */
export function colorSlot(key: string, slots = 4): number {
  let hash = 0
  for (const char of key) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  return hash % slots
}
