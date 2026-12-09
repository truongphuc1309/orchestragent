import { isValidElement } from 'react'
import type { RouteObject } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { ComponentsPage } from '@/pages/dev/ComponentsPage'
import { NotFoundPage } from '@/pages/error/NotFoundPage'
import { HomePlaceholderPage } from '@/pages/HomePlaceholderPage'

vi.mock('@/pages/HomePlaceholderPage', () => ({ HomePlaceholderPage: () => null }))
vi.mock('@/pages/error/NotFoundPage', () => ({ NotFoundPage: () => null }))
vi.mock('@/pages/dev/ComponentsPage', () => ({ ComponentsPage: () => null }))

function elementType(route: RouteObject | undefined) {
  return isValidElement(route?.element) ? route.element.type : undefined
}

describe('routes', () => {
  it('shows the start page at /', () => {
    expect(elementType(routes.find((route) => route.path === '/'))).toBe(HomePlaceholderPage)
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
    expect(production.routes.map((route) => route.path)).toEqual(['/', '*'])
  })
})
