import { z } from 'zod'

export const statusColorSchema = z.enum(['grey', 'blue', 'green', 'yellow', 'red', 'purple', 'orange', 'teal', 'pink'])
export type StatusColor = z.infer<typeof statusColorSchema>

/** What a status means to the workflow; names and colours are free. */
export const statusCategorySchema = z.enum(['todo', 'in_progress', 'done'])
export type StatusCategory = z.infer<typeof statusCategorySchema>

/** A status of a workspace (`GET /api/workspaces/{id}/statuses`, by category, then by place). */
export const statusSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  color: statusColorSchema,
  category: statusCategorySchema,
  issueCount: z.number().int().nonnegative(),
})
export type Status = z.infer<typeof statusSchema>

export type StatusValues = { name: string; color: StatusColor; category: StatusCategory }
export type MoveDirection = 'up' | 'down'
