import { describe, expect, it } from 'vitest'
import { AVATAR_SIZES } from '@constants/avatarSizes'

describe('AVATAR_SIZES', () => {
  it('holds the avatar sizes of the design, smallest first', () => {
    expect(AVATAR_SIZES).toEqual([16, 20, 24, 28, 32, 36, 48, 80, 96])
  })
})
