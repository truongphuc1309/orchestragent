import { letters } from '@/features/workspace'

/*
 * The limits of a project, for a message before anything is sent. The server decides (backend `ProjectName`,
 * `ProjectDescription`, `ProjectKey`); the suggested key exists only here.
 */
export const NAME_MAX_LENGTH = 80
export const DESCRIPTION_MAX_LENGTH = 2_000

/** A key from a project name: its first three letters ("Mobile App" gives MOB), accents dropped. */
export function suggestProjectKey(name: string): string {
  return letters(name).slice(0, 3).toUpperCase()
}

export function projectNameError(name: string): string | null {
  const length = name.trim().length
  if (length === 0) return 'Name is required.'
  return length > NAME_MAX_LENGTH ? `Name must be at most ${NAME_MAX_LENGTH} characters.` : null
}

/** Where a project's page is; `base` is the workspace's address (`/w/acme`). */
export function projectPath(base: string, key: string): string {
  return `${base}/projects/${key.toLowerCase()}`
}
