/*
 * The limits of an issue, for a message before anything is sent. The server decides (backend `IssueTitle`,
 * `IssueDescription`, `IssuePolicy`).
 */
export const TITLE_MAX_LENGTH = 200
export const DESCRIPTION_MAX_LENGTH = 20_000
export const MAX_LISTED = 500

export function titleError(title: string): string | null {
  const length = title.trim().length
  return length === 0 || length > TITLE_MAX_LENGTH ? `Title must be 1 to ${TITLE_MAX_LENGTH} characters.` : null
}

export function descriptionError(description: string): string | null {
  return description.length > DESCRIPTION_MAX_LENGTH
    ? `Description must be at most ${DESCRIPTION_MAX_LENGTH.toLocaleString('en')} characters.`
    : null
}

/** Where an issue's page is; `base` is the workspace's address (`/w/acme`). The page also opens with a lower-case key. */
export function issuePath(base: string, key: string): string {
  return `${base}/issues/${key}`
}
