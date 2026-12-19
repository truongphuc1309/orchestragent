import type { Role } from './schemas'

/*
 * Who may do what in a workspace. The truth is the backend's `MemberPolicy`
 * (domain/workspace/policy/MemberPolicy.java); this copy only decides what the page offers, and must say the same:
 * its test holds the same hand-written truth tables as `MemberPolicyTest`.
 */

/** Change the role of, or remove, someone with this role. */
export function canManage(actor: Role, target: Role): boolean {
  if (actor === 'owner') return true
  return actor === 'admin' && target === 'member'
}

/** Give someone this role. */
export function canGrant(actor: Role, role: Role): boolean {
  if (actor === 'owner') return true
  return actor === 'admin' && role === 'member'
}

/** Change someone's role from `from` to `to`. */
export function canChangeRole(actor: Role, from: Role, to: Role): boolean {
  return canManage(actor, from) && canGrant(actor, to)
}

export function canRemove(actor: Role, target: Role): boolean {
  return canManage(actor, target)
}

/** Invite someone with this role (never as owner). */
export function canInvite(actor: Role, role: Role): boolean {
  return role !== 'owner' && actor !== 'member' && canGrant(actor, role)
}

/** See, resend and revoke pending invitations. */
export function canManageInvitations(actor: Role): boolean {
  return actor !== 'member'
}

/** Rename the workspace and change its picture. */
export function canEditWorkspace(actor: Role): boolean {
  return actor !== 'member'
}

const LABELS: Record<Role, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' }

export function roleLabel(role: Role): string {
  return LABELS[role]
}
