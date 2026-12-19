import { z } from 'zod'
import { PRIORITIES, type Priority } from '@constants/priority'

/** The value of the assignee filter for issues that nobody has. */
export const UNASSIGNED = 'none'

/** What a list is narrowed to: several values of one filter widen it, several filters narrow it. */
export type IssueFilterValues = {
  /** Project keys. */
  projects: string[]
  /** Status IDs. */
  statuses: string[]
  /** Person IDs, or `UNASSIGNED`. */
  assignees: string[]
  priorities: Priority[]
}

export const NO_FILTERS: IssueFilterValues = { projects: [], statuses: [], assignees: [], priorities: [] }

/** Which issues a list is about: one's own, the whole workspace, or one project. */
export type IssueScope = { page: 'mine' } | { page: 'all' } | { page: 'project'; projectKey: string }

const storedSchema = z.object({
  projects: z.array(z.string()),
  statuses: z.array(z.string()),
  assignees: z.array(z.string()),
  priorities: z.array(z.enum(PRIORITIES)),
})

export function isFiltered(filters: IssueFilterValues): boolean {
  return Object.values(filters).some((values) => values.length > 0)
}

/** The browser keeps the choice for each person, workspace and page. */
export function filterKey(personId: string, workspaceId: string, scope: IssueScope): string {
  const page = scope.page === 'project' ? `project.${scope.projectKey}` : scope.page
  return `oa.issues.filters.${personId}.${workspaceId}.${page}`
}

/** What was stored; nothing chosen when there is nothing, it is broken, or the storage cannot be read. */
export function readFilters(key: string): IssueFilterValues {
  try {
    const parsed = storedSchema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    return parsed.success ? parsed.data : NO_FILTERS
  } catch {
    return NO_FILTERS
  }
}

export function writeFilters(key: string, filters: IssueFilterValues): void {
  try {
    if (isFiltered(filters)) localStorage.setItem(key, JSON.stringify(filters))
    else localStorage.removeItem(key)
  } catch {
    // Storage refused (private mode): the choice lasts until the page is left.
  }
}

/** What can still be chosen: keys of active projects, statuses and members. */
export type KnownValues = { projects: string[]; statuses: string[]; people: string[] }

/** Without the projects, statuses and people that are gone since the filter was chosen. */
export function dropUnknown(filters: IssueFilterValues, known: KnownValues): IssueFilterValues {
  return {
    projects: filters.projects.filter((key) => known.projects.includes(key)),
    statuses: filters.statuses.filter((id) => known.statuses.includes(id)),
    assignees: filters.assignees.filter((id) => id === UNASSIGNED || known.people.includes(id)),
    priorities: filters.priorities,
  }
}

/** The query of `GET /api/workspaces/{id}/issues`, starting with "?", or empty. A project page names its own project. */
export function issueQuery(scope: IssueScope, filters: IssueFilterValues): string {
  const query = new URLSearchParams()
  if (scope.page === 'mine') query.set('mine', 'true')
  for (const key of scope.page === 'project' ? [scope.projectKey] : filters.projects) query.append('project', key)
  for (const id of filters.statuses) query.append('status', id)
  for (const id of filters.assignees) query.append('assignee', id)
  for (const priority of filters.priorities) query.append('priority', priority)
  const text = query.toString()
  return text === '' ? '' : `?${text}`
}
