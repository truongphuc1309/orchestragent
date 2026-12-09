/** Up to two capital letters from a person's name: "Ana Silva" → "AS", "minh" → "M". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] ?? '?'
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/** A stable colour slot (0 to 3) for a name, so the same person keeps the same colour everywhere. */
export function colorSlot(key: string, slots = 4): number {
  let hash = 0
  for (const char of key) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0
  return hash % slots
}
