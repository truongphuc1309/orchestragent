import { afterEach, describe, expect, it, vi } from 'vitest'
import { currentPath, goTo, signInUrl } from '@/shared/api/location'

afterEach(() => {
  window.history.pushState({}, '', '/')
})

describe('currentPath', () => {
  it('is the path and the query of the page', () => {
    window.history.pushState({}, '', '/w/acme/issues/WEB-12?view=board')
    expect(currentPath()).toBe('/w/acme/issues/WEB-12?view=board')
  })
})

describe('goTo', () => {
  it('loads the address as a full page', () => {
    const target = { assign: vi.fn() }
    goTo('/sign-in', target)
    expect(target.assign).toHaveBeenCalledWith('/sign-in')
  })
})

describe('signInUrl', () => {
  it('is the bare sign-in page without arguments', () => {
    expect(signInUrl()).toBe('/sign-in')
  })

  it('carries the page to come back to, encoded', () => {
    expect(signInUrl({ returnTo: '/device?code=WDJB-MJHT' })).toBe('/sign-in?returnTo=%2Fdevice%3Fcode%3DWDJB-MJHT')
  })

  it('carries the reason', () => {
    expect(signInUrl({ notice: 'signed_out' })).toBe('/sign-in?notice=signed_out')
    expect(signInUrl({ returnTo: '/x', notice: 'session_ended' })).toBe('/sign-in?returnTo=%2Fx&notice=session_ended')
  })
})
