import { describe, expect, it } from 'vitest'
import { googleSignInUrl, safeReturnTo } from '@/features/auth/returnTo'

describe('safeReturnTo', () => {
  it.each(['/', '/w/acme/issues/WEB-12', '/device?code=WDJB-MJHT', '/issues#comment-3', '/a//b'])(
    'keeps the app page %j',
    (path) => {
      expect(safeReturnTo(path)).toBe(path)
    },
  )

  it.each([
    ['another host', '//evil.com'],
    ['another host with a path', '//evil.com/w/acme'],
    ['an absolute address', 'https://evil.com'],
    ['a script address', 'javascript:alert(1)'],
    ['a backslash read as a slash', '/\\evil.com'],
    ['a backslash anywhere', '/issues\\..\\x'],
    ['a tab browsers drop', '/\t/evil.com'],
    ['a line break', '/\n/evil.com'],
    ['a relative path', 'issues'],
    ['an empty value', ''],
  ])('replaces %s with /', (_name, value) => {
    expect(safeReturnTo(value)).toBe('/')
  })

  it('uses / when there is nothing to return to', () => {
    expect(safeReturnTo(null)).toBe('/')
    expect(safeReturnTo(undefined)).toBe('/')
  })
})

describe('googleSignInUrl', () => {
  it('starts Google sign-in on the server with the encoded page to come back to', () => {
    expect(googleSignInUrl('/device?code=WDJB-MJHT')).toBe(
      '/oauth2/authorization/google?returnTo=%2Fdevice%3Fcode%3DWDJB-MJHT',
    )
  })

  it.each(['//evil.com', 'https://evil.com', '/\\evil'])('never passes the foreign address %j on', (value) => {
    expect(googleSignInUrl(value)).toBe('/oauth2/authorization/google?returnTo=%2F')
  })

  it('returns to / by default', () => {
    expect(googleSignInUrl(null)).toBe('/oauth2/authorization/google?returnTo=%2F')
  })
})
