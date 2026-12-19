import { describe, expect, it } from 'vitest'
import { canDeleteIssue } from '@/features/issue/permissions'
import { OTHER_MEMBER, SAMPLE_ISSUE, SAMPLE_ME } from '../../support/samples'

describe('canDeleteIssue', () => {
  // The same table as the backend's IssueServiceTest.creatorsAdminsAndOwnersDelete.
  it.each([
    ['member', 'the creator', SAMPLE_ME.id, true],
    ['member', 'somebody else', OTHER_MEMBER.userId, false],
    ['admin', 'somebody else', OTHER_MEMBER.userId, true],
    ['owner', 'somebody else', OTHER_MEMBER.userId, true],
  ] as const)('%s, %s: %s may: %s', (role, _who, meId, allowed) => {
    expect(canDeleteIssue(role, meId, SAMPLE_ISSUE)).toBe(allowed)
  })
})
