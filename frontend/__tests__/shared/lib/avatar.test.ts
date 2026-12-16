import { describe, expect, it } from 'vitest'
import { colorSlot, initials } from '@/shared/lib/avatar'

describe('initials', () => {
  it.each([
    ['Ana Silva', 'AS'],
    ['minh', 'MI'],
    ['A', 'A'],
    ['  b  ', 'B'],
    // A letter outside the basic plane counts as one, and an accent typed as its own character belongs to its letter.
    [String.fromCodePoint(0x10428) + 'x', String.fromCodePoint(0x10400) + 'X'],
    ['e' + String.fromCodePoint(0x301) + 'a', String.fromCodePoint(0xc9) + 'A'],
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
