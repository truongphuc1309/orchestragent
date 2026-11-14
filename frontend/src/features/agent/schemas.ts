import { z } from 'zod'

export const runtimeStatusSchema = z.enum(['online', 'offline'])
export type RuntimeStatus = z.infer<typeof runtimeStatusSchema>

/** One AI tool on one computer that has registered with the workspace. */
export const runtimeSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  ownerName: z.string(),
  deviceName: z.string(),
  provider: z.string(),
  providerVersion: z.string(),
  status: runtimeStatusSchema,
  lastHeartbeatAt: z.string(),
})
export type Runtime = z.infer<typeof runtimeSchema>

/** The part of a runtime an agent shows. */
export const runtimeSummarySchema = z.object({
  id: z.uuid(),
  deviceName: z.string(),
  provider: z.string(),
  status: runtimeStatusSchema,
})
export type RuntimeSummary = z.infer<typeof runtimeSummarySchema>

/** How hard the tool should think. Null on an agent means "the tool's default". */
export const effortSchema = z.enum(['low', 'medium', 'high', 'xhigh', 'max'])
export type Effort = z.infer<typeof effortSchema>

/** What the tool may do without asking. Null on an agent means "the computer's own setting". */
export const permissionModeSchema = z.enum(['plan', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions'])
export type PermissionMode = z.infer<typeof permissionModeSchema>

export const agentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  instructions: z.string(),
  model: z.string().nullable(),
  effort: effortSchema.nullable(),
  permissionMode: permissionModeSchema.nullable(),
  /** The picture, served to members of the workspace; null shows the agent icon. */
  avatarUrl: z.string().nullable(),
  skillCount: z.number().int(),
  runtime: runtimeSummarySchema.nullable(),
  createdById: z.uuid(),
  createdByName: z.string(),
  archived: z.boolean(),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
})
export type Agent = z.infer<typeof agentSchema>

/** One skill of an agent: the whole text of its SKILL.md, with the name and description read from it by the server. */
export const skillSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  content: z.string(),
  updatedAt: z.string(),
})
export type Skill = z.infer<typeof skillSchema>

export const MAX_AGENT_NAME = 60
export const MAX_INSTRUCTIONS = 20_000
export const MAX_MODEL = 100

/** What the model, effort and permission lists show for "not chosen": the server then stores null. */
export const DEFAULT_CHOICE = '__default__'

export const agentFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name for the agent')
    .max(MAX_AGENT_NAME, `Use at most ${MAX_AGENT_NAME} characters`),
  instructions: z.string().max(MAX_INSTRUCTIONS, `Use at most ${MAX_INSTRUCTIONS} characters`),
  runtimeId: z.string().min(1, 'Choose where the agent runs'),
  /** A model ID or alias, or {@link DEFAULT_CHOICE}. */
  model: z.string().trim().max(MAX_MODEL, `Use at most ${MAX_MODEL} characters`),
  effort: z.union([effortSchema, z.literal(DEFAULT_CHOICE)]),
  permissionMode: z.union([permissionModeSchema, z.literal(DEFAULT_CHOICE)]),
})
export type AgentForm = z.infer<typeof agentFormSchema>

/** What is sent to the server: the "default" choices become null. */
export interface AgentRequest {
  name: string
  instructions: string
  runtimeId: string
  model: string | null
  effort: Effort | null
  permissionMode: PermissionMode | null
}

export function toAgentRequest(form: AgentForm): AgentRequest {
  return {
    name: form.name,
    instructions: form.instructions,
    runtimeId: form.runtimeId,
    model: form.model === DEFAULT_CHOICE || form.model === '' ? null : form.model,
    effort: form.effort === DEFAULT_CHOICE ? null : form.effort,
    permissionMode: form.permissionMode === DEFAULT_CHOICE ? null : form.permissionMode,
  }
}
