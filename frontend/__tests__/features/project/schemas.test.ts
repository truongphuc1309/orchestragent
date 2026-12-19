import { describe, expect, it } from 'vitest'
import { projectSchema } from '@/features/project/schemas'
import { ARCHIVED_PROJECT, SAMPLE_PROJECT } from '../../support/samples'

describe('projectSchema', () => {
  it('reads the answers of the server', () => {
    expect(projectSchema.parse(SAMPLE_PROJECT)).toEqual(SAMPLE_PROJECT)
    expect(projectSchema.parse(ARCHIVED_PROJECT)).toEqual(ARCHIVED_PROJECT)
  })

  it.each([
    ['a lower-case key', { key: 'web' }],
    ['a negative count', { issueCount: -1 }],
    ['no archived flag', { archived: undefined }],
    ['a date without a zone', { createdAt: '2026-12-01T09:00:00' }],
  ])('refuses %s', (_what, change) => {
    expect(projectSchema.safeParse({ ...SAMPLE_PROJECT, ...change }).success).toBe(false)
  })
})
