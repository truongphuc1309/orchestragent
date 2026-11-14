import { z } from 'zod'
import { statusRefSchema } from '@/features/status/schemas'

/**
 * Why an issue needs a person although nobody moved it: an agent finished and its work awaits review, or the
 * agent's run failed. It goes away when the issue changes status, a new run starts, or the review is done.
 */
export const attentionSchema = z.enum(['review', 'failed'])
export type Attention = z.infer<typeof attentionSchema>

export const prioritySchema = z.enum(['none', 'low', 'medium', 'high', 'urgent'])
export type Priority = z.infer<typeof prioritySchema>
/** From most to least urgent, the order people expect in a menu. */
export const PRIORITIES: readonly Priority[] = ['urgent', 'high', 'medium', 'low', 'none']

export const PRIORITY_LABEL: Record<Priority, string> = {
  none: 'No priority',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export const actorTypeSchema = z.enum(['member', 'agent', 'system'])
export type ActorType = z.infer<typeof actorTypeSchema>

/** A member, an agent or the system. The ID is null for the system. */
export const actorSchema = z.object({
  type: actorTypeSchema,
  id: z.uuid().nullable(),
  name: z.string(),
  // Only members can have a picture; agents and the system always have null.
  avatarUrl: z.string().nullable(),
})
export type Actor = z.infer<typeof actorSchema>

/** {@code key} is how people name the issue: its project's key and its number in that project (WEB-12). */
export const issueSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  key: z.string(),
  number: z.number().int(),
  title: z.string(),
  description: z.string(),
  status: statusRefSchema,
  attention: attentionSchema.nullable(),
  priority: prioritySchema,
  assignee: actorSchema.nullable(),
  creator: actorSchema,
  position: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Issue = z.infer<typeof issueSchema>

export const issueListSchema = z.object({
  items: z.array(issueSchema),
  total: z.number().int(),
})
export type IssueList = z.infer<typeof issueListSchema>

export const commentSchema = z.object({
  id: z.uuid(),
  issueId: z.uuid(),
  author: actorSchema,
  body: z.string(),
  createdAt: z.string(),
})
export type Comment = z.infer<typeof commentSchema>

export const MAX_TITLE = 200
export const MAX_DESCRIPTION = 20_000
export const MAX_COMMENT = 10_000

export const titleSchema = z
  .string()
  .trim()
  .min(1, 'Enter a title')
  .max(MAX_TITLE, `Use at most ${MAX_TITLE} characters`)

export const createIssueFormSchema = z.object({
  projectId: z.string().min(1, 'Choose a project'),
  title: titleSchema,
  description: z.string().max(MAX_DESCRIPTION, `Use at most ${MAX_DESCRIPTION} characters`),
  /** The status ID, or the empty string until the statuses are known: the server then picks the first to-do one. */
  statusId: z.string(),
  priority: prioritySchema,
  /** The assignee as encoded by assignee.ts (member:<id>, agent:<id>), or the empty string for nobody. */
  assignee: z.string(),
})
export type CreateIssueForm = z.infer<typeof createIssueFormSchema>

export const commentFormSchema = z.object({
  body: z.string().trim().min(1, 'Write something first').max(MAX_COMMENT, `Use at most ${MAX_COMMENT} characters`),
})
export type CommentForm = z.infer<typeof commentFormSchema>

/** Sending work back from review: what should change is required. */
export const requestChangesFormSchema = z.object({
  comment: z.string().trim().min(1, 'Say what should change').max(MAX_COMMENT, `Use at most ${MAX_COMMENT} characters`),
})
export type RequestChangesForm = z.infer<typeof requestChangesFormSchema>

/** A member (user ID) or an agent (agent ID) an issue is assigned to. */
export interface AssigneeRef {
  type: 'member' | 'agent'
  id: string
}

/** What the create dialog sends; it mirrors the server's request. */
export interface NewIssue {
  projectId: string
  title: string
  description: string
  /** Null: the server picks the first status of the "to do" category. */
  statusId: string | null
  priority: Priority
  assignee: AssigneeRef | null
}

/** Where a dragged issue lands: a column (a status ID) and the issues directly above and below the drop spot. */
export interface MoveTarget {
  statusId: string
  aboveId: string | null
  belowId: string | null
}
