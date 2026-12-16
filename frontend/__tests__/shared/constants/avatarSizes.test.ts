import { describe, expect, it } from 'vitest'
import { AVATAR_SIZES } from '@constants/avatarSizes'

describe('AVATAR_SIZES', () => {
  it('holds the six avatar sizes of the design, smallest first', () => {
    expect(AVATAR_SIZES).toEqual([16, 20, 24, 32, 48, 80, 96])
  })
})
