import { describe, expect, it } from 'vitest'
import { canManageProjects } from '@/features/project/permissions'

// The same truth table as the backend's `IssuePoliciesTest`.
describe('canManageProjects', () => {
  it.each([
    ['owner', true],
    ['admin', true],
    ['member', false],
  ] as const)('%s: %s', (role, allowed) => {
    expect(canManageProjects(role)).toBe(allowed)
  })
})
