import { z } from 'zod'
import { apiRequest, apiSend } from '@/shared/api/client'
import { statusSchema, type MoveDirection, type Status, type StatusValues } from './schemas'

const base = (workspaceId: string) => `/api/workspaces/${encodeURIComponent(workspaceId)}/statuses`
const one = (workspaceId: string, id: string) => `${base(workspaceId)}/${encodeURIComponent(id)}`

export function fetchStatuses(workspaceId: string): Promise<Status[]> {
  return apiRequest(base(workspaceId), z.array(statusSchema))
}

export function createStatus(workspaceId: string, values: StatusValues): Promise<Status> {
  return apiRequest(base(workspaceId), statusSchema, { method: 'POST', body: values })
}

export function editStatus(workspaceId: string, id: string, values: StatusValues): Promise<Status> {
  return apiRequest(one(workspaceId, id), statusSchema, { method: 'PATCH', body: values })
}

/** One place inside the category; answers every status in its new order. */
export function moveStatus(workspaceId: string, id: string, direction: MoveDirection): Promise<Status[]> {
  return apiRequest(`${one(workspaceId, id)}/move`, z.array(statusSchema), { method: 'POST', body: { direction } })
}

/** A status that has issues is only deleted when they have somewhere to go. */
export function deleteStatus(workspaceId: string, id: string, moveIssuesTo?: string): Promise<void> {
  const query = moveIssuesTo === undefined ? '' : `?moveIssuesTo=${encodeURIComponent(moveIssuesTo)}`
  return apiSend(one(workspaceId, id) + query, { method: 'DELETE' })
}
