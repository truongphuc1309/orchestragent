import { describe, expect, it } from 'vitest'
import {
  canChangeRole,
  canEditWorkspace,
  canGrant,
  canInvite,
  canManage,
  canManageInvitations,
  canRemove,
  roleLabel,
} from '@/features/workspace/permissions'
import type { Role } from '@/features/workspace/schemas'

/*
 * The same hand-written truth tables as the backend's MemberPolicyTest: when one changes, both change.
 * Rows are the actor, columns the target (or the role given).
 */
const ROLES: Role[] = ['owner', 'admin', 'member']

const MANAGE: Record<Role, Record<Role, boolean>> = {
  owner: { owner: true, admin: true, member: true },
  admin: { owner: false, admin: false, member: true },
  member: { owner: false, admin: false, member: false },
}

const GRANT: Record<Role, Record<Role, boolean>> = {
  owner: { owner: true, admin: true, member: true },
  admin: { owner: false, admin: false, member: true },
  member: { owner: false, admin: false, member: false },
}

const INVITE: Record<Role, Record<Role, boolean>> = {
  owner: { owner: false, admin: true, member: true },
  admin: { owner: false, admin: false, member: true },
  member: { owner: false, admin: false, member: false },
}

const pairs = ROLES.flatMap((actor) => ROLES.map((other) => [actor, other] as const))

describe('permissions (mirror of MemberPolicy)', () => {
  it.each(pairs)('%s manages (changes the role of, removes) %s: table', (actor, target) => {
    expect(canManage(actor, target)).toBe(MANAGE[actor][target])
    expect(canRemove(actor, target)).toBe(MANAGE[actor][target])
  })

  it.each(pairs)('%s gives the role %s: table', (actor, role) => {
    expect(canGrant(actor, role)).toBe(GRANT[actor][role])
  })

  it.each(pairs)('%s invites as %s: table, never as owner', (actor, role) => {
    expect(canInvite(actor, role)).toBe(INVITE[actor][role])
  })

  it('lets an owner change any role to any role', () => {
    for (const from of ROLES) for (const to of ROLES) expect(canChangeRole('owner', from, to)).toBe(true)
  })

  it('lets an admin change only a member to a member, and a member nothing', () => {
    for (const from of ROLES) {
      for (const to of ROLES) {
        expect(canChangeRole('admin', from, to)).toBe(from === 'member' && to === 'member')
        expect(canChangeRole('member', from, to)).toBe(false)
      }
    }
  })

  it.each([
    ['owner', true],
    ['admin', true],
    ['member', false],
  ] as const)('%s manages invitations and edits the workspace: %s', (role, allowed) => {
    expect(canManageInvitations(role)).toBe(allowed)
    expect(canEditWorkspace(role)).toBe(allowed)
  })

  it('names the roles', () => {
    expect(ROLES.map(roleLabel)).toEqual(['Owner', 'Admin', 'Member'])
  })
})
