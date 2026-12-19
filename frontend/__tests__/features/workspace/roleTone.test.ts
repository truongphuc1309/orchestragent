import { describe, expect, it } from 'vitest'
import { roleTone } from '@/features/workspace/roleTone'

describe('roleTone', () => {
  it('shows admins in blue and the other roles neutral', () => {
    expect([roleTone('owner'), roleTone('admin'), roleTone('member')]).toEqual(['neutral', 'info', 'neutral'])
  })
})
