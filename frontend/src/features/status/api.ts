import { z } from 'zod'
import { apiRequest } from '@/shared/api/client'
import { statusSchema, type Status, type StatusChanges, type StatusForm } from './schemas'

const base = (workspaceId: string) => `/api/workspaces/${workspaceId}/statuses`

/** The statuses of the workspace in board order, each with the number of issues in it. */
export function listStatuses(workspaceId: string, signal?: AbortSignal): Promise<Status[]> {
  return apiRequest(base(workspaceId), { schema: z.array(statusSchema), signal })
}

export function createStatus(workspaceId: string, form: StatusForm): Promise<Status> {
  return apiRequest(base(workspaceId), {
    method: 'POST',
    body: { name: form.name, color: form.color, category: form.category },
    schema: statusSchema,
  })
}

export function updateStatus(workspaceId: string, statusId: string, changes: StatusChanges): Promise<Status> {
  return apiRequest(`${base(workspaceId)}/${statusId}`, { method: 'PATCH', body: changes, schema: statusSchema })
}

/** {@code moveTo} is where the issues of the status go; the server insists on it when there are any. */
export function deleteStatus(workspaceId: string, statusId: string, moveTo: string | null): Promise<void> {
  const query = moveTo === null ? '' : `?moveTo=${encodeURIComponent(moveTo)}`
  return apiRequest(`${base(workspaceId)}/${statusId}${query}`, { method: 'DELETE', schema: z.undefined() })
}

/** Sets the board order: every status ID of the workspace exactly once. */
export function reorderStatuses(workspaceId: string, ids: readonly string[]): Promise<Status[]> {
  return apiRequest(`${base(workspaceId)}/order`, { method: 'PUT', body: { ids }, schema: z.array(statusSchema) })
}
