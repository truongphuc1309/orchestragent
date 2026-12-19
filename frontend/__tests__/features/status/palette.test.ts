import { describe, expect, it } from 'vitest'
import { CATEGORIES, COLORS, toneOf } from '@/features/status/palette'
import { statusCategorySchema, statusColorSchema } from '@/features/status/schemas'

describe('palette', () => {
  it('draws every colour of the server in a tone of its own', () => {
    expect(COLORS.map(({ color }) => color)).toEqual(statusColorSchema.options)
    expect(new Set(COLORS.map(({ tone }) => tone)).size).toBe(9)
    expect([toneOf('grey'), toneOf('blue'), toneOf('purple'), toneOf('teal')]).toEqual(['neutral', 'info', 'discovery', 'teal'])
  })

  it('names every category in the order of the board', () => {
    expect(CATEGORIES.map(({ category }) => category)).toEqual(statusCategorySchema.options)
    expect(CATEGORIES.map(({ label }) => label)).toEqual(['To do', 'In progress', 'Done'])
  })
})
