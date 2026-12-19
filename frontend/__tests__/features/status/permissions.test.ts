import { describe, expect, it } from 'vitest'
import { canManageStatuses } from '@/features/status/permissions'

// The same truth table as the backend's `IssuePoliciesTest`.
describe('canManageStatuses', () => {
  it.each([
    ['owner', true],
    ['admin', true],
    ['member', false],
  ] as const)('%s: %s', (role, allowed) => {
    expect(canManageStatuses(role)).toBe(allowed)
  })
})
