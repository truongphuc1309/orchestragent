import { describe, expect, it } from 'vitest'
import { descriptionError, issuePath, titleError } from '@/features/issue/rules'

describe('issue rules', () => {
  it('a title has 1 to 200 characters, spaces around it not counted', () => {
    expect(titleError('   ')).toBe('Title must be 1 to 200 characters.')
    expect(titleError(` ${'a'.repeat(200)} `)).toBeNull()
    expect(titleError('a'.repeat(201))).toBe('Title must be 1 to 200 characters.')
  })

  it('a description has at most 20,000 characters and may be empty', () => {
    expect(descriptionError('')).toBeNull()
    expect(descriptionError('a'.repeat(20_000))).toBeNull()
    expect(descriptionError('a'.repeat(20_001))).toBe('Description must be at most 20,000 characters.')
  })

  it('the page of an issue is under its workspace', () => {
    expect(issuePath('/w/acme', 'WEB-12')).toBe('/w/acme/issues/WEB-12')
  })
})
