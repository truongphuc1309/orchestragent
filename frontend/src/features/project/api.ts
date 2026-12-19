import { z } from 'zod'
import { apiRequest } from '@/shared/api/client'
import { projectSchema, type NewProject, type Project, type ProjectChanges } from './schemas'

const base = (workspaceId: string) => `/api/workspaces/${encodeURIComponent(workspaceId)}/projects`
const one = (workspaceId: string, key: string) => `${base(workspaceId)}/${encodeURIComponent(key)}`

export function fetchProjects(workspaceId: string): Promise<Project[]> {
  return apiRequest(base(workspaceId), z.array(projectSchema))
}

export function createProject(workspaceId: string, project: NewProject): Promise<Project> {
  return apiRequest(base(workspaceId), projectSchema, { method: 'POST', body: project })
}

export function editProject(workspaceId: string, key: string, changes: ProjectChanges): Promise<Project> {
  return apiRequest(one(workspaceId, key), projectSchema, { method: 'PATCH', body: changes })
}

export function archiveProject(workspaceId: string, key: string): Promise<Project> {
  return apiRequest(`${one(workspaceId, key)}/archive`, projectSchema, { method: 'POST' })
}

export function restoreProject(workspaceId: string, key: string): Promise<Project> {
  return apiRequest(`${one(workspaceId, key)}/restore`, projectSchema, { method: 'POST' })
}
