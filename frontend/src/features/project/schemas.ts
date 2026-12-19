import { z } from 'zod'

/** A project of a workspace (`GET /api/workspaces/{id}/projects`, active ones first, each group by name). */
export const projectSchema = z.object({
  id: z.uuid(),
  /** Upper case, never changes; the address uses it in lower case. */
  key: z.string().regex(/^[A-Z]{2,10}$/),
  name: z.string(),
  description: z.string(),
  /** Read only until it is restored. */
  archived: z.boolean(),
  issueCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime({ offset: true }),
})
export type Project = z.infer<typeof projectSchema>

export type NewProject = { name: string; key: string; description: string }
export type ProjectChanges = { name: string; description: string }
