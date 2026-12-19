import { describe, expect, it } from 'vitest'
import { statusSchema } from '@/features/status/schemas'
import { SAMPLE_STATUSES } from '../../support/samples'

describe('statusSchema', () => {
  it('reads the answers of the server', () => {
    for (const status of SAMPLE_STATUSES) expect(statusSchema.parse(status)).toEqual(status)
  })

  it.each([
    ['an unknown colour', { color: 'black' }],
    ['an unknown category', { category: 'blocked' }],
    ['a negative count', { issueCount: -1 }],
  ])('refuses %s', (_what, change) => {
    expect(statusSchema.safeParse({ ...SAMPLE_STATUSES[0], ...change }).success).toBe(false)
  })
})
