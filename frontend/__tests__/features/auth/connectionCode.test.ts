import { describe, expect, it } from 'vitest'
import { normalizeConnectionCode } from '@/features/auth/connectionCode'

describe('normalizeConnectionCode', () => {
  it.each([
    ['WDJB-MJHT', 'WDJB-MJHT'],
    ['wdjbmjht', 'WDJB-MJHT'],
    ['wdjb-mjht', 'WDJB-MJHT'],
    [' WDJB MJHT ', 'WDJB-MJHT'],
    ['w-d-j-b-m-j-h-t', 'WDJB-MJHT'],
    ['BCDF\tGHJK', 'BCDF-GHJK'],
  ])('reads %j as %s', (input, code) => {
    expect(normalizeConnectionCode(input)).toBe(code)
  })

  it.each([
    ['too short', 'WDJB-MJH'],
    ['too long', 'WDJB-MJHTX'],
    ['a vowel', 'WDJB-MJHA'],
    ['a digit', 'WDJB-MJH1'],
    ['a look-alike letter', 'WDJB-MJHY'],
    ['other signs', 'WDJB_MJHT'],
    ['nothing', ''],
  ])('refuses %s', (_name, input) => {
    expect(normalizeConnectionCode(input)).toBeNull()
  })
})
