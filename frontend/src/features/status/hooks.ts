import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createStatus, deleteStatus, editStatus, fetchStatuses, moveStatus } from './api'
import type { MoveDirection, Status, StatusValues } from './schemas'

export const statusesQueryKey = (workspaceId: string) => ['workspaces', workspaceId, 'statuses'] as const

export function useStatuses(workspaceId: string) {
  return useQuery({ queryKey: statusesQueryKey(workspaceId), queryFn: () => fetchStatuses(workspaceId) })
}

function useStatusChange<T, R>(workspaceId: string, send: (input: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () => client.invalidateQueries({ queryKey: statusesQueryKey(workspaceId) }),
  })
}

export function useCreateStatus(workspaceId: string) {
  return useStatusChange(workspaceId, (values: StatusValues) => createStatus(workspaceId, values))
}

export function useEditStatus(workspaceId: string, id: string) {
  return useStatusChange(workspaceId, (values: StatusValues) => editStatus(workspaceId, id, values))
}

export function useDeleteStatus(workspaceId: string) {
  return useStatusChange(workspaceId, (id: string) => deleteStatus(workspaceId, id))
}

/** The answer is the whole list in its new order. One move after the other: an older answer must not win. */
export function useMoveStatus(workspaceId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, direction }: { id: string; direction: MoveDirection }) => moveStatus(workspaceId, id, direction),
    scope: { id: 'status-order' },
    onSuccess: (statuses) => client.setQueryData<Status[]>(statusesQueryKey(workspaceId), statuses),
  })
}
