import { z } from 'zod'

/** The colours a status can have. The server accepts exactly these names; the classes are in `palette.ts`. */
export const STATUS_COLORS = ['gray', 'blue', 'green', 'yellow', 'orange', 'red', 'purple', 'teal', 'pink'] as const
export const statusColorSchema = z.enum(STATUS_COLORS)
export type StatusColor = z.infer<typeof statusColorSchema>

/**
 * What a status means for the work, whatever its name: the agents and the review gate use the category (an agent
 * that starts moves the issue to the first "in progress" status, approving moves it to the first "done" one,
 * sending it back to the first "to do" one). A workspace always has at least one status of each category.
 */
export const STATUS_CATEGORIES = ['todo', 'in_progress', 'done'] as const
export const statusCategorySchema = z.enum(STATUS_CATEGORIES)
export type StatusCategory = z.infer<typeof statusCategorySchema>

export const STATUS_CATEGORY_LABEL: Record<StatusCategory, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
}

/** A status as an issue carries it. */
export const statusRefSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  color: statusColorSchema,
  category: statusCategorySchema,
})
export type StatusRef = z.infer<typeof statusRefSchema>

/** A status of the workspace with the number of issues in it; the list is in board order. */
export const statusSchema = statusRefSchema.extend({ issueCount: z.number().int() })
export type Status = z.infer<typeof statusSchema>

export const MAX_STATUS_NAME = 30

export const statusFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name for the status')
    .max(MAX_STATUS_NAME, `Use at most ${MAX_STATUS_NAME} characters`),
  color: statusColorSchema,
  category: statusCategorySchema,
})
export type StatusForm = z.infer<typeof statusFormSchema>

export interface StatusChanges {
  name?: string
  color?: StatusColor
  category?: StatusCategory
}

/** The first status of a category in board order: where the review gate and the agents send an issue. */
export function firstOfCategory<T extends { category: StatusCategory }>(
  statuses: readonly T[],
  category: StatusCategory,
): T | undefined {
  return statuses.find((status) => status.category === category)
}

/** True when {@code status} is the only one of its category: it can be neither deleted nor moved to another category. */
export function isLastOfCategory(statuses: readonly StatusRef[], status: StatusRef): boolean {
  return statuses.filter((candidate) => candidate.category === status.category).length <= 1
}
