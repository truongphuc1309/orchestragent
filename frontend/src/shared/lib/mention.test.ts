import { describe, expect, it } from 'vitest'
import { applyMention, findMentionQuery, suggestMentions } from './mention'

describe('findMentionQuery', () => {
  it('finds the word being typed after an @', () => {
    expect(findMentionQuery('hello @Rev', 10)).toEqual({ start: 6, query: 'Rev' })
  })

  it('finds an @ with nothing typed yet', () => {
    expect(findMentionQuery('hello @', 7)).toEqual({ start: 6, query: '' })
    expect(findMentionQuery('@', 1)).toEqual({ start: 0, query: '' })
  })

  it('lets the query hold spaces, because agent names may', () => {
    expect(findMentionQuery('ask @Code Rev', 13)).toEqual({ start: 4, query: 'Code Rev' })
  })

  it('does not treat an address as a mention', () => {
    expect(findMentionQuery('mail me at a@b', 14)).toBeNull()
  })

  it('stops at the end of the line', () => {
    expect(findMentionQuery('@Rev\nnext line', 14)).toBeNull()
  })

  it('finds nothing when there is no @ before the caret', () => {
    expect(findMentionQuery('plain text', 5)).toBeNull()
    expect(findMentionQuery('@Rev later', 0)).toBeNull()
  })

  it('does not look far back for an @', () => {
    expect(findMentionQuery(`@${'x'.repeat(80)}`, 81)).toBeNull()
  })

  it('uses the nearest @ when there are several', () => {
    expect(findMentionQuery('@One and @Tw', 12)).toEqual({ start: 9, query: 'Tw' })
  })
})

describe('suggestMentions', () => {
  const names = ['Builder', 'Code Reviewer', 'Reviewer', 'Tester']

  it('puts names that start with the query before names that only contain it', () => {
    expect(suggestMentions(names, 'rev')).toEqual(['Reviewer', 'Code Reviewer'])
  })

  it('ignores case', () => {
    expect(suggestMentions(names, 'BUILD')).toEqual(['Builder'])
  })

  it('gives the first names for an empty query', () => {
    expect(suggestMentions(names, '')).toEqual(names)
  })

  it('gives at most six names', () => {
    const many = Array.from({ length: 10 }, (_, index) => `Agent ${index}`)
    expect(suggestMentions(many, 'agent')).toHaveLength(6)
  })

  it('gives nothing when no name matches', () => {
    expect(suggestMentions(names, 'zzz')).toEqual([])
  })
})

describe('applyMention', () => {
  it('replaces the typed mention with the full name and a space', () => {
    const value = 'ask @Rev now'
    const result = applyMention(value, { start: 4, query: 'Rev' }, 8, 'Code Reviewer')
    expect(result.value).toBe('ask @Code Reviewer  now')
    expect(result.caret).toBe('ask @Code Reviewer '.length)
  })

  it('works at the end of the text', () => {
    const result = applyMention('@Bu', { start: 0, query: 'Bu' }, 3, 'Builder')
    expect(result).toEqual({ value: '@Builder ', caret: 9 })
  })
})
