import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  acceptInvitation,
  changeRole,
  createWorkspace,
  fetchInvitation,
  fetchInvitations,
  fetchMembers,
  fetchMyInvitations,
  fetchOverview,
  fetchWorkspaces,
  invite,
  leaveWorkspace,
  markWorkspaceOpened,
  removeMember,
  removeWorkspaceAvatar,
  renameWorkspace,
  resendInvitation,
  revokeInvitation,
  uploadWorkspaceAvatar,
} from './api'
import type { Member, NewInvitation, Role, Workspace } from './schemas'

/** The person's workspaces. Every query of one workspace starts with `['workspaces', id]`. */
export const workspacesQueryKey = ['workspaces'] as const
export const membersQueryKey = (workspaceId: string) => ['workspaces', workspaceId, 'members'] as const
export const invitationsQueryKey = (workspaceId: string) => ['workspaces', workspaceId, 'invitations'] as const
export const overviewQueryKey = (workspaceId: string) => ['workspaces', workspaceId, 'overview'] as const
/**
 * Every list and page of issues of a workspace. Here and not in the issue feature because projects and statuses, which
 * that feature uses, must refresh the issues that show their names.
 */
export const issuesQueryKey = (workspaceId: string) => ['workspaces', workspaceId, 'issues'] as const
/** Invitations belong to the person, not to a workspace they are in. */
export const myInvitationsQueryKey = ['me', 'invitations'] as const
export const invitationQueryKey = (invitationId: string) => ['invitations', invitationId] as const

export function useWorkspaces() {
  return useQuery({ queryKey: workspacesQueryKey, queryFn: fetchWorkspaces })
}

/** Puts a changed workspace into the cached list, so the switcher and the menu follow without a reload. */
function replaceWorkspace(client: QueryClient, changed: Workspace) {
  client.setQueryData<Workspace[]>(workspacesQueryKey, (list) =>
    list?.map((workspace) => (workspace.id === changed.id ? changed : workspace)),
  )
}

export function useCreateWorkspace() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: createWorkspace,
    onSuccess: async (created) => {
      client.setQueryData<Workspace[]>(workspacesQueryKey, (list) => [created, ...(list ?? [])])
      await client.invalidateQueries({ queryKey: workspacesQueryKey, exact: true })
    },
  })
}

function useWorkspaceChange<T>(send: (input: T) => Promise<Workspace>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: send,
    // One after the other: each answer holds the whole workspace, an older one must not win.
    scope: { id: 'workspace-settings' },
    onSuccess: (changed) => replaceWorkspace(client, changed),
  })
}

export function useRenameWorkspace(workspaceId: string) {
  return useWorkspaceChange((name: string) => renameWorkspace(workspaceId, name))
}

export function useUploadWorkspaceAvatar(workspaceId: string) {
  return useWorkspaceChange((picture: Blob) => uploadWorkspaceAvatar(workspaceId, picture))
}

export function useRemoveWorkspaceAvatar(workspaceId: string) {
  return useWorkspaceChange<void>(() => removeWorkspaceAvatar(workspaceId))
}

/** Tells the server which workspace the person is in, for the next landing. Silent: nothing to show on failure. */
export function useMarkWorkspaceOpened() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: markWorkspaceOpened,
    onSuccess: () => client.invalidateQueries({ queryKey: workspacesQueryKey, exact: true }),
  })
}

export function useOverview(workspaceId: string) {
  return useQuery({ queryKey: overviewQueryKey(workspaceId), queryFn: () => fetchOverview(workspaceId) })
}

export function useMembers(workspaceId: string) {
  return useQuery({ queryKey: membersQueryKey(workspaceId), queryFn: () => fetchMembers(workspaceId) })
}

export function useChangeRole(workspaceId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: Role }) => changeRole(workspaceId, userId, role),
    onSuccess: async (changed) => {
      client.setQueryData<Member[]>(membersQueryKey(workspaceId), (list) =>
        list?.map((member) => (member.userId === changed.userId ? changed : member)),
      )
      // The caller's own role may have changed: the list carries it.
      await client.invalidateQueries({ queryKey: workspacesQueryKey, exact: true })
    },
  })
}

export function useRemoveMember(workspaceId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => removeMember(workspaceId, userId),
    onSuccess: async (_nothing, userId) => {
      client.setQueryData<Member[]>(membersQueryKey(workspaceId), (list) => list?.filter((m) => m.userId !== userId))
      await client.invalidateQueries({ queryKey: overviewQueryKey(workspaceId) })
    },
  })
}

/** After leaving, the workspace's cached data is dropped and the list is fetched again. */
export function useLeaveWorkspace(workspaceId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => leaveWorkspace(workspaceId),
    onSuccess: async () => {
      client.removeQueries({ queryKey: ['workspaces', workspaceId] })
      await client.invalidateQueries({ queryKey: workspacesQueryKey, exact: true })
    },
  })
}

export function usePendingInvitations(workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: invitationsQueryKey(workspaceId),
    queryFn: () => fetchInvitations(workspaceId),
    enabled,
  })
}

function useInvitationChange<T, R>(workspaceId: string, send: (input: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: invitationsQueryKey(workspaceId) }),
        client.invalidateQueries({ queryKey: overviewQueryKey(workspaceId) }),
      ])
    },
  })
}

export function useInvite(workspaceId: string) {
  return useInvitationChange(workspaceId, (invitations: NewInvitation[]) => invite(workspaceId, invitations))
}

export function useResendInvitation(workspaceId: string) {
  return useInvitationChange(workspaceId, (invitationId: string) => resendInvitation(workspaceId, invitationId))
}

export function useRevokeInvitation(workspaceId: string) {
  return useInvitationChange(workspaceId, (invitationId: string) => revokeInvitation(workspaceId, invitationId))
}

export function useMyInvitations() {
  return useQuery({ queryKey: myInvitationsQueryKey, queryFn: fetchMyInvitations })
}

export function useInvitation(invitationId: string) {
  return useQuery({ queryKey: invitationQueryKey(invitationId), queryFn: () => fetchInvitation(invitationId) })
}

/** Joins with one invitation; the workspace list and the invitation lists change with it. */
export function useAcceptInvitation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: acceptInvitation,
    onSuccess: async (joined, invitationId) => {
      client.setQueryData<Workspace[]>(workspacesQueryKey, (list) =>
        list === undefined || list.some((w) => w.id === joined.id) ? list : [joined, ...list],
      )
      await Promise.all([
        client.invalidateQueries({ queryKey: workspacesQueryKey, exact: true }),
        client.invalidateQueries({ queryKey: myInvitationsQueryKey }),
        client.invalidateQueries({ queryKey: invitationQueryKey(invitationId) }),
      ])
    },
  })
}
