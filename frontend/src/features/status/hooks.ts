import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { issueKeys } from '@/features/issue/hooks'
import { createStatus, deleteStatus, listStatuses, reorderStatuses, updateStatus } from './api'
import { statusKeys } from './keys'
import type { StatusChanges, StatusForm } from './schemas'

export function useStatuses(workspaceId: string) {
  return useQuery({ queryKey: statusKeys.all(workspaceId), queryFn: ({ signal }) => listStatuses(workspaceId, signal) })
}

/** Issues carry their status (name and colour), so every change of a status refreshes them as well. */
export function useRefreshStatuses(workspaceId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: statusKeys.all(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: issueKeys.all(workspaceId) }),
    ])
}

export function useCreateStatus(workspaceId: string) {
  const refresh = useRefreshStatuses(workspaceId)
  return useMutation({ mutationFn: (form: StatusForm) => createStatus(workspaceId, form), onSuccess: refresh })
}

export function useUpdateStatus(workspaceId: string) {
  const refresh = useRefreshStatuses(workspaceId)
  return useMutation({
    mutationFn: ({ statusId, changes }: { statusId: string; changes: StatusChanges }) =>
      updateStatus(workspaceId, statusId, changes),
    onSuccess: refresh,
  })
}

export function useDeleteStatus(workspaceId: string) {
  const refresh = useRefreshStatuses(workspaceId)
  return useMutation({
    mutationFn: ({ statusId, moveTo }: { statusId: string; moveTo: string | null }) =>
      deleteStatus(workspaceId, statusId, moveTo),
    onSuccess: refresh,
  })
}

export function useReorderStatuses(workspaceId: string) {
  const refresh = useRefreshStatuses(workspaceId)
  return useMutation({ mutationFn: (ids: readonly string[]) => reorderStatuses(workspaceId, ids), onSuccess: refresh })
}
