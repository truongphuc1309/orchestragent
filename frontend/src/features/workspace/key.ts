/*
 * The workspace key: 2 to 10 letters A to Z, the workspace's address. The server decides (backend `WorkspaceKey`);
 * the suggestion exists only here.
 */
export const KEY_MAX_LENGTH = 10

/** Letters A to Z of a text, accents dropped ("École" gives "Ecole", "Đà" gives "Da"). */
export function letters(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[đĐ]/g, (c) => (c === 'đ' ? 'd' : 'D'))
    .replace(/[^A-Za-z]/g, '')
}

/** A key from a workspace name: initials of several words, the start of one word ("Studio Nine" SN, "Acme" ACME). */
export function suggestKey(name: string): string {
  const words = name.trim().split(/\s+/).map(letters).filter((word) => word !== '')
  if (words.length === 0) return ''
  const key = words.length === 1 ? (words[0] ?? '').slice(0, 4) : words.map((word) => word.charAt(0)).join('').slice(0, 4)
  return key.toUpperCase()
}

/** What the key field keeps of what is typed: capital letters only, at most 10. */
export function cleanKeyInput(value: string): string {
  return value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, KEY_MAX_LENGTH)
}

export function isValidKey(key: string): boolean {
  return /^[A-Z]{2,10}$/.test(key)
}

/** The address part of a key: `/w/acme`. */
export function workspacePath(key: string): string {
  return `/w/${key.toLowerCase()}`
}

/** The page a person lands on in a workspace: My Issues. */
export const HOME_PAGE = 'my-issues'

/** The landing page of a workspace; every link that opens a workspace uses it. */
export function homePath(key: string): string {
  return `${workspacePath(key)}/${HOME_PAGE}`
}
