import { describe, expect, it } from 'vitest'
import { DEFAULT_STATUSES, DONE, IN_PROGRESS, status, statusId, TODO } from '@/test/fixtures'
import { firstOfCategory, isLastOfCategory, MAX_STATUS_NAME, statusFormSchema } from './schemas'

const REVIEW = status({ id: statusId(10), name: 'Code review', color: 'orange', category: 'in_progress' })

describe('firstOfCategory', () => {
  it('is the first status of the category in board order', () => {
    expect(firstOfCategory([TODO, REVIEW, IN_PROGRESS, DONE], 'in_progress')).toBe(REVIEW)
    expect(firstOfCategory([TODO, IN_PROGRESS, REVIEW, DONE], 'in_progress')).toBe(IN_PROGRESS)
    expect(firstOfCategory(DEFAULT_STATUSES, 'done')).toBe(DONE)
  })

  it('is nothing when the category has no status', () => {
    expect(firstOfCategory([TODO], 'done')).toBeUndefined()
  })
})

describe('isLastOfCategory', () => {
  it('is true for the only status of a category and false when it has company', () => {
    const all = [TODO, REVIEW, IN_PROGRESS, DONE]
    expect(isLastOfCategory(all, TODO)).toBe(true)
    expect(isLastOfCategory(all, DONE)).toBe(true)
    expect(isLastOfCategory(all, REVIEW)).toBe(false)
    expect(isLastOfCategory(all, IN_PROGRESS)).toBe(false)
  })
})

describe('status form', () => {
  const valid = { name: 'QA', color: 'teal', category: 'in_progress' }

  it('trims the name', () => {
    expect(statusFormSchema.parse({ ...valid, name: '  QA  ' }).name).toBe('QA')
  })

  it.each([
    ['an empty name', { ...valid, name: '   ' }],
    ['a name that is too long', { ...valid, name: 'x'.repeat(MAX_STATUS_NAME + 1) }],
    ['a colour outside the palette', { ...valid, color: 'chartreuse' }],
    ['a category that does not exist', { ...valid, category: 'blocked' }],
  ])('refuses %s', (_name, input) => {
    expect(statusFormSchema.safeParse(input).success).toBe(false)
  })

  it('accepts a name of exactly the longest length', () => {
    expect(statusFormSchema.safeParse({ ...valid, name: 'x'.repeat(MAX_STATUS_NAME) }).success).toBe(true)
  })
})
