import { z } from 'zod'
import { statusSchema } from '@/features/status'
import { PRIORITIES, type Priority } from '@constants/priority'

const timestamp = z.iso.datetime({ offset: true })

/** `WEB-12`: the key of the project and a number; never changes. */
const issueKeySchema = z.string().regex(/^[A-Z]{2,10}-[1-9]\d*$/)

/** Who did something or has an issue. Only people until agents exist (PLAN Step 7). */
export const personSchema = z.object({
  type: z.literal('person'),
  id: z.uuid(),
  name: z.string(),
  avatarUrl: z.string().startsWith('/api/').nullable(),
})
export type Person = z.infer<typeof personSchema>

/** An issue as lists show it. */
export const issueSchema = z.object({
  id: z.uuid(),
  key: issueKeySchema,
  title: z.string(),
  /** An archived project makes its issues read only. */
  project: z.object({ key: z.string(), name: z.string(), archived: z.boolean() }),
  status: statusSchema.omit({ issueCount: true }),
  priority: z.enum(PRIORITIES),
  assignee: personSchema.nullable(),
  creator: personSchema,
  createdAt: timestamp,
  updatedAt: timestamp,
})
export type Issue = z.infer<typeof issueSchema>

/** A list, the last updated first; `more` when the server left some out (it sends at most 500). */
export const issueListSchema = z.object({ issues: z.array(issueSchema), more: z.boolean() })
export type IssueList = z.infer<typeof issueListSchema>

/** One change of status or assignee. Status names are those of the time of the change. */
export const issueEventSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['status', 'assignee']),
  actor: personSchema,
  source: z.enum(['web', 'cli']),
  statusFrom: z.string().nullable(),
  statusTo: z.string().nullable(),
  assigneeFrom: personSchema.nullable(),
  assigneeTo: personSchema.nullable(),
  createdAt: timestamp,
})
export type IssueEvent = z.infer<typeof issueEventSchema>

/** An issue with what only its own page shows; events oldest first. */
export const issueDetailsSchema = z.object({
  issue: issueSchema,
  description: z.string(),
  events: z.array(issueEventSchema),
})
export type IssueDetails = z.infer<typeof issueDetailsSchema>

export type NewIssue = {
  project: string
  title: string
  description: string
  statusId: string
  priority: Priority
  assigneeId: string | null
}

/** Only what changes: a value that is left out stays; `assigneeId: null` takes the assignee off. */
export type IssueChanges = Partial<Omit<NewIssue, 'project'>>
