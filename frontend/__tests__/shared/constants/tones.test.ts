import { describe, expect, it } from 'vitest'
import { TONES } from '@constants/tones'

describe('TONES', () => {
  it('lists the nine tones of the design in their order', () => {
    expect(TONES).toEqual(['neutral', 'info', 'success', 'warning', 'danger', 'discovery', 'orange', 'teal', 'pink'])
  })
})
