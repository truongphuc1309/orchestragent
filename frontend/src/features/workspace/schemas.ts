import { z } from 'zod'

const timestamp = z.iso.datetime({ offset: true })
const pictureUrl = z.string().startsWith('/api/').nullable()

export const roleSchema = z.enum(['owner', 'admin', 'member'])
export type Role = z.infer<typeof roleSchema>

/** A workspace of the signed-in person, with their role in it (`GET /api/workspaces`, last opened first). */
export const workspaceSchema = z.object({
  id: z.uuid(),
  /** Upper case; the address uses it in lower case. */
  key: z.string().regex(/^[A-Z]{2,10}$/),
  name: z.string(),
  avatarUrl: pictureUrl,
  role: roleSchema,
  createdAt: timestamp,
})
export type Workspace = z.infer<typeof workspaceSchema>

export const memberSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  email: z.string(),
  avatarUrl: pictureUrl,
  role: roleSchema,
  joinedAt: timestamp,
})
export type Member = z.infer<typeof memberSchema>

/** A pending invitation of the members page; `expired` until it is resent or revoked. */
export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  role: roleSchema,
  sentAt: timestamp,
  expiresAt: timestamp,
  expired: z.boolean(),
})
export type Invitation = z.infer<typeof invitationSchema>

export const invitationStateSchema = z.enum(['valid', 'expired', 'revoked', 'joined', 'used', 'other_account'])
export type InvitationState = z.infer<typeof invitationStateSchema>

/** An invitation as the invited person sees it (invitation page, onboarding). */
export const invitationPageSchema = z.object({
  id: z.uuid(),
  state: invitationStateSchema,
  workspaceId: z.uuid(),
  workspaceKey: z.string().regex(/^[A-Z]{2,10}$/),
  workspaceName: z.string(),
  workspaceAvatarUrl: pictureUrl,
  memberCount: z.number().int().nonnegative(),
  inviterName: z.string(),
  role: roleSchema,
  invitedEmail: z.string(),
  yourEmail: z.string(),
  expiresAt: timestamp,
})
export type InvitationPage = z.infer<typeof invitationPageSchema>

export const personSchema = z.object({ id: z.uuid(), displayName: z.string(), avatarUrl: pictureUrl })

/** Counts of the Information page; areas not built yet answer 0. */
export const overviewSchema = z.object({
  members: z.number().int().nonnegative(),
  pendingInvitations: z.number().int().nonnegative(),
  /** The active ones. */
  projects: z.number().int().nonnegative(),
  archivedProjects: z.number().int().nonnegative(),
  openIssues: z.number().int().nonnegative(),
  agents: z.number().int().nonnegative(),
  machinesOnline: z.number().int().nonnegative(),
  owners: z.array(personSchema),
})
export type Overview = z.infer<typeof overviewSchema>

export type NewInvitation = { email: string; role: Role }
