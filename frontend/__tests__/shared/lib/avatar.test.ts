import { describe, expect, it } from 'vitest'
import { colorSlot, initials } from '@/shared/lib/avatar'

describe('initials', () => {
  it.each([
    ['Ana Silva', 'AS'],
    ['minh', 'M'],
    ['  Lena   Maria Kowalski ', 'LK'],
    ['Đặng Thu', 'ĐT'],
    ['', '?'],
  ])('%j gives %j', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })
})

describe('colorSlot', () => {
  it('gives the same name the same slot every time', () => {
    expect(colorSlot('Ana Silva')).toBe(colorSlot('Ana Silva'))
  })

  it('stays inside the available slots and uses more than one', () => {
    const slots = new Set(['Ana Silva', 'Minh Tran', 'Lena Kowalski', 'Bo', 'Chen Wei', 'Dara'].map((n) => colorSlot(n)))
    for (const slot of slots) expect(slot).toBeGreaterThanOrEqual(0)
    for (const slot of slots) expect(slot).toBeLessThan(4)
    expect(slots.size).toBeGreaterThan(1)
  })
})
