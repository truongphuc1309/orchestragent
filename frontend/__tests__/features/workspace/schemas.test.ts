import { describe, expect, it } from 'vitest'
import {
  invitationPageSchema,
  invitationSchema,
  memberSchema,
  overviewSchema,
  workspaceSchema,
} from '@/features/workspace/schemas'
import {
  SAMPLE_INVITATION,
  SAMPLE_INVITATION_PAGE,
  SAMPLE_MEMBER,
  SAMPLE_OVERVIEW,
  SAMPLE_WORKSPACE,
} from '../../support/samples'

describe('workspace schemas', () => {
  it('read the answers of the server', () => {
    expect(workspaceSchema.parse(SAMPLE_WORKSPACE)).toEqual(SAMPLE_WORKSPACE)
    expect(memberSchema.parse(SAMPLE_MEMBER)).toEqual(SAMPLE_MEMBER)
    expect(invitationSchema.parse(SAMPLE_INVITATION)).toEqual(SAMPLE_INVITATION)
    expect(invitationPageSchema.parse(SAMPLE_INVITATION_PAGE)).toEqual(SAMPLE_INVITATION_PAGE)
    expect(overviewSchema.parse(SAMPLE_OVERVIEW)).toEqual(SAMPLE_OVERVIEW)
  })

  it.each([
    ['a lower-case key', { key: 'acme' }],
    ['a one-letter key', { key: 'A' }],
    ['an unknown role', { role: 'guest' }],
    ['a picture address outside the API', { avatarUrl: 'https://evil.example/x.png' }],
    ['a date without a zone', { createdAt: '2026-11-03T09:00:00' }],
  ])('refuse a workspace with %s', (_what, change) => {
    expect(workspaceSchema.safeParse({ ...SAMPLE_WORKSPACE, ...change }).success).toBe(false)
  })

  it('know every state of an invitation page', () => {
    for (const state of ['valid', 'expired', 'revoked', 'joined', 'used', 'other_account']) {
      expect(invitationPageSchema.safeParse({ ...SAMPLE_INVITATION_PAGE, state }).success).toBe(true)
    }
    expect(
      invitationPageSchema.safeParse({
        ...SAMPLE_INVITATION_PAGE,
        state: 'pending',
      }).success,
    ).toBe(false)
    expect(
      invitationPageSchema.safeParse({
        ...SAMPLE_INVITATION_PAGE,
        memberCount: -1,
      }).success,
    ).toBe(false)
  })
})
