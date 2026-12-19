import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { issuesQueryKey, overviewQueryKey } from '@/features/workspace'
import { archiveProject, createProject, editProject, fetchProjects, restoreProject } from './api'
import type { NewProject, Project, ProjectChanges } from './schemas'

export const projectsQueryKey = (workspaceId: string) => ['workspaces', workspaceId, 'projects'] as const

/** Every project of the workspace, archived ones included and last. */
export function useProjects(workspaceId: string) {
  return useQuery({ queryKey: projectsQueryKey(workspaceId), queryFn: () => fetchProjects(workspaceId) })
}

/**
 * The list holds the order and the sidebar's entries, the overview the counts, and issues show the project's name and
 * whether it is archived: all are fetched again.
 */
function useProjectChange<T>(workspaceId: string, send: (input: T) => Promise<Project>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: projectsQueryKey(workspaceId) }),
        client.invalidateQueries({ queryKey: overviewQueryKey(workspaceId) }),
        client.invalidateQueries({ queryKey: issuesQueryKey(workspaceId) }),
      ])
    },
  })
}

export function useCreateProject(workspaceId: string) {
  return useProjectChange(workspaceId, (project: NewProject) => createProject(workspaceId, project))
}

export function useEditProject(workspaceId: string, key: string) {
  return useProjectChange(workspaceId, (changes: ProjectChanges) => editProject(workspaceId, key, changes))
}

export function useArchiveProject(workspaceId: string) {
  return useProjectChange(workspaceId, (key: string) => archiveProject(workspaceId, key))
}

export function useRestoreProject(workspaceId: string) {
  return useProjectChange(workspaceId, (key: string) => restoreProject(workspaceId, key))
}
