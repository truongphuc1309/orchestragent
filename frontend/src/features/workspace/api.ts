import { z } from 'zod'
import { apiRequest, apiSend } from '@/shared/api/client'
import {
  invitationPageSchema,
  invitationSchema,
  memberSchema,
  overviewSchema,
  workspaceSchema,
  type Invitation,
  type InvitationPage,
  type Member,
  type NewInvitation,
  type Overview,
  type Role,
  type Workspace,
} from './schemas'

const base = (workspaceId: string) => `/api/workspaces/${encodeURIComponent(workspaceId)}`

export function fetchWorkspaces(): Promise<Workspace[]> {
  return apiRequest('/api/workspaces', z.array(workspaceSchema))
}

export function createWorkspace(input: { name: string; key: string }): Promise<Workspace> {
  return apiRequest('/api/workspaces', workspaceSchema, { method: 'POST', body: input })
}

export function renameWorkspace(workspaceId: string, name: string): Promise<Workspace> {
  return apiRequest(base(workspaceId), workspaceSchema, { method: 'PATCH', body: { name } })
}

export function uploadWorkspaceAvatar(workspaceId: string, picture: Blob): Promise<Workspace> {
  const form = new FormData()
  form.set('file', picture, 'avatar.png')
  return apiRequest(`${base(workspaceId)}/avatar`, workspaceSchema, { method: 'PUT', body: form })
}

export function removeWorkspaceAvatar(workspaceId: string): Promise<Workspace> {
  return apiRequest(`${base(workspaceId)}/avatar`, workspaceSchema, { method: 'DELETE' })
}

/** Makes this the workspace the person lands on next time. */
export function markWorkspaceOpened(workspaceId: string): Promise<void> {
  return apiSend(`${base(workspaceId)}/opened`, { method: 'POST' })
}

export function fetchOverview(workspaceId: string): Promise<Overview> {
  return apiRequest(`${base(workspaceId)}/overview`, overviewSchema)
}

export function fetchMembers(workspaceId: string): Promise<Member[]> {
  return apiRequest(`${base(workspaceId)}/members`, z.array(memberSchema))
}

export function changeRole(workspaceId: string, userId: string, role: Role): Promise<Member> {
  return apiRequest(`${base(workspaceId)}/members/${encodeURIComponent(userId)}`, memberSchema, {
    method: 'PATCH',
    body: { role },
  })
}

export function removeMember(workspaceId: string, userId: string): Promise<void> {
  return apiSend(`${base(workspaceId)}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' })
}

export function leaveWorkspace(workspaceId: string): Promise<void> {
  return apiSend(`${base(workspaceId)}/leave`, { method: 'POST' })
}

export function fetchInvitations(workspaceId: string): Promise<Invitation[]> {
  return apiRequest(`${base(workspaceId)}/invitations`, z.array(invitationSchema))
}

/** One address or several (onboarding); all are refused together when one is wrong. */
export function invite(workspaceId: string, invitations: NewInvitation[]): Promise<Invitation[]> {
  return apiRequest(`${base(workspaceId)}/invitations`, z.array(invitationSchema), {
    method: 'POST',
    body: { invitations },
  })
}

export function resendInvitation(workspaceId: string, invitationId: string): Promise<Invitation> {
  return apiRequest(`${base(workspaceId)}/invitations/${encodeURIComponent(invitationId)}/resend`, invitationSchema, {
    method: 'POST',
  })
}

export function revokeInvitation(workspaceId: string, invitationId: string): Promise<void> {
  return apiSend(`${base(workspaceId)}/invitations/${encodeURIComponent(invitationId)}`, { method: 'DELETE' })
}

/** The valid invitations for the signed-in person's email (onboarding). */
export function fetchMyInvitations(): Promise<InvitationPage[]> {
  return apiRequest('/api/me/invitations', z.array(invitationPageSchema))
}

export function fetchInvitation(invitationId: string): Promise<InvitationPage> {
  return apiRequest(`/api/invitations/${encodeURIComponent(invitationId)}`, invitationPageSchema)
}

export function acceptInvitation(invitationId: string): Promise<Workspace> {
  return apiRequest(`/api/invitations/${encodeURIComponent(invitationId)}/accept`, workspaceSchema, { method: 'POST' })
}
