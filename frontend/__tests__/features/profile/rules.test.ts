import { describe, expect, it } from 'vitest'
import { bioError, nameError, pictureError } from '@/features/profile/rules'

describe('nameError', () => {
  it.each(['', '   ', '\t'])('needs a name (%j)', (name) => {
    expect(nameError(name)).toBe('Name is required.')
  })

  it('accepts 100 characters, not counting spaces at the ends, and no more', () => {
    expect(nameError(`  ${'a'.repeat(100)}  `)).toBeNull()
    expect(nameError('a'.repeat(101))).toBe('Name must be at most 100 characters.')
  })
})

describe('bioError', () => {
  it('accepts nothing and up to 500 characters', () => {
    expect(bioError('')).toBeNull()
    expect(bioError('a'.repeat(500))).toBeNull()
    expect(bioError('a'.repeat(501))).toBe('About you must be at most 500 characters.')
  })
})

describe('pictureError', () => {
  const MB = 1024 * 1024

  it.each(['image/png', 'image/jpeg', 'image/webp'])('accepts %s of 2 MB', (type) => {
    expect(pictureError({ type, size: 2 * MB })).toBeNull()
  })

  it.each(['image/gif', 'image/svg+xml', 'application/pdf', ''])('refuses the type %j', (type) => {
    expect(pictureError({ type, size: 10 })).toBe('Choose a PNG, JPG or WebP picture.')
  })

  it('refuses a byte more than 2 MB, and an empty file', () => {
    expect(pictureError({ type: 'image/png', size: 2 * MB + 1 })).toBe('The picture must be at most 2 MB.')
    expect(pictureError({ type: 'image/png', size: 0 })).toBe('The file is empty.')
  })
})
