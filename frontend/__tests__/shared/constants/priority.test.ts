import { describe, expect, it } from 'vitest'
import { PRIORITIES, priorityLabel } from '@constants/priority'

describe('PRIORITIES', () => {
  it('goes from the most to the least urgent', () => {
    expect(PRIORITIES).toEqual(['urgent', 'high', 'medium', 'low', 'none'])
  })
})

describe('priorityLabel', () => {
  it.each([
    ['urgent', 'Urgent'],
    ['high', 'High'],
    ['medium', 'Medium'],
    ['low', 'Low'],
    ['none', 'None'],
  ] as const)('names %s "%s"', (priority, label) => {
    expect(priorityLabel(priority)).toBe(label)
  })
})
