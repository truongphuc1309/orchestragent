import { isValidElement } from 'react'
import type { RouteObject } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { RequireAuth } from '@/app/layouts/RequireAuth'
import { routes } from '@/app/routes'
import { DeviceApprovalPage } from '@/pages/auth/DeviceApprovalPage'
import { SignInPage } from '@/pages/auth/SignInPage'
import { ComputersPage } from '@/pages/computers/ComputersPage'
import { ComponentsPage } from '@/pages/dev/ComponentsPage'
import { NotFoundPage } from '@/pages/error/NotFoundPage'
import { HomePlaceholderPage } from '@/pages/HomePlaceholderPage'
import { ProfilePage } from '@/pages/profile/ProfilePage'

vi.mock('@/app/layouts/RequireAuth', () => ({ RequireAuth: () => null }))
vi.mock('@/pages/HomePlaceholderPage', () => ({ HomePlaceholderPage: () => null }))
vi.mock('@/pages/auth/SignInPage', () => ({ SignInPage: () => null }))
vi.mock('@/pages/auth/DeviceApprovalPage', () => ({ DeviceApprovalPage: () => null }))
vi.mock('@/pages/computers/ComputersPage', () => ({ ComputersPage: () => null }))
vi.mock('@/pages/error/NotFoundPage', () => ({ NotFoundPage: () => null }))
vi.mock('@/pages/profile/ProfilePage', () => ({ ProfilePage: () => null }))
vi.mock('@/pages/dev/ComponentsPage', () => ({ ComponentsPage: () => null }))

function elementType(route: RouteObject | undefined) {
  return isValidElement(route?.element) ? route.element.type : undefined
}

const guard = routes.find((route) => elementType(route) === RequireAuth)

describe('routes', () => {
  it('shows the sign-in page to everybody', () => {
    expect(elementType(routes.find((route) => route.path === '/sign-in'))).toBe(SignInPage)
  })

  it.each([
    ['/', HomePlaceholderPage],
    ['/device', DeviceApprovalPage],
    ['/computers', ComputersPage],
    ['/profile', ProfilePage],
  ])('puts %s behind the sign-in guard', (path, page) => {
    expect(guard?.path).toBeUndefined()
    expect(elementType(guard?.children?.find((route) => route.path === path))).toBe(page)
    expect(routes.find((route) => route.path === path)).toBeUndefined()
  })

  it('ends with the not-found page for every other address', () => {
    const last = routes.at(-1)
    expect(last?.path).toBe('*')
    expect(elementType(last)).toBe(NotFoundPage)
  })

  it('loads the component gallery lazily at /dev/components in development', async () => {
    const gallery = routes.find((route) => route.path === '/dev/components')
    expect(gallery?.element).toBeUndefined()
    const lazy = gallery?.lazy
    if (typeof lazy !== 'function') throw new Error('the gallery route must be lazy')
    await expect(lazy()).resolves.toEqual({ Component: ComponentsPage })
  })

  it('has no gallery route in a production build', async () => {
    vi.stubEnv('DEV', false)
    vi.resetModules()
    const production = await import('@/app/routes')
    expect(production.routes.map((route) => route.path)).toEqual(['/sign-in', undefined, '*'])
  })
})
