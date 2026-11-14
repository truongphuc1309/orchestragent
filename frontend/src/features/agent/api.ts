import { z } from 'zod'
import { apiRequest } from '@/shared/api/client'
import {
  agentSchema,
  runtimeSchema,
  skillSchema,
  toAgentRequest,
  type Agent,
  type AgentForm,
  type Runtime,
  type Skill,
} from './schemas'

const base = (workspaceId: string) => `/api/workspaces/${workspaceId}`

export function listRuntimes(workspaceId: string, signal?: AbortSignal): Promise<Runtime[]> {
  return apiRequest(`${base(workspaceId)}/runtimes`, { schema: z.array(runtimeSchema), signal })
}

/** Active agents only, unless {@code includeArchived} is set. */
export function listAgents(workspaceId: string, includeArchived: boolean, signal?: AbortSignal): Promise<Agent[]> {
  const query = includeArchived ? '?includeArchived=true' : ''
  return apiRequest(`${base(workspaceId)}/agents${query}`, { schema: z.array(agentSchema), signal })
}

export function createAgent(workspaceId: string, form: AgentForm): Promise<Agent> {
  return apiRequest(`${base(workspaceId)}/agents`, { method: 'POST', body: toAgentRequest(form), schema: agentSchema })
}

/** Replaces the editable fields of the agent. */
export function updateAgent(workspaceId: string, agentId: string, form: AgentForm): Promise<Agent> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}`, {
    method: 'PUT',
    body: toAgentRequest(form),
    schema: agentSchema,
  })
}

export function archiveAgent(workspaceId: string, agentId: string): Promise<Agent> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/archive`, { method: 'POST', schema: agentSchema })
}

export function restoreAgent(workspaceId: string, agentId: string): Promise<Agent> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/restore`, { method: 'POST', schema: agentSchema })
}

export function uploadAgentAvatar(workspaceId: string, agentId: string, file: File): Promise<Agent> {
  const form = new FormData()
  form.append('file', file)
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/avatar`, { method: 'PUT', body: form, schema: agentSchema })
}

export function removeAgentAvatar(workspaceId: string, agentId: string): Promise<Agent> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/avatar`, { method: 'DELETE', schema: agentSchema })
}

export function listSkills(workspaceId: string, agentId: string, signal?: AbortSignal): Promise<Skill[]> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/skills`, { schema: z.array(skillSchema), signal })
}

/** A skill is the whole text of its SKILL.md; the server reads the name and description from it. */
export function createSkill(workspaceId: string, agentId: string, content: string): Promise<Skill> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/skills`, {
    method: 'POST',
    body: { content },
    schema: skillSchema,
  })
}

export function updateSkill(workspaceId: string, agentId: string, skillId: string, content: string): Promise<Skill> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/skills/${skillId}`, {
    method: 'PUT',
    body: { content },
    schema: skillSchema,
  })
}

export function deleteSkill(workspaceId: string, agentId: string, skillId: string): Promise<void> {
  return apiRequest(`${base(workspaceId)}/agents/${agentId}/skills/${skillId}`, {
    method: 'DELETE',
    schema: z.undefined(),
  })
}
