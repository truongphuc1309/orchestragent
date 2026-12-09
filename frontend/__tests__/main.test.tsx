import { isValidElement, StrictMode, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const dom = vi.hoisted(() => {
  const render = vi.fn((_node: unknown) => {})
  const createRoot = vi.fn((_element: Element) => ({ render, unmount: vi.fn() }))
  return { render, createRoot }
})
vi.mock('react-dom/client', () => ({ createRoot: dom.createRoot }))
vi.mock('@/app/App', () => ({ App: () => null }))

describe('main', () => {
  beforeEach(() => {
    vi.resetModules()
    dom.render.mockClear()
    dom.createRoot.mockClear()
    document.body.innerHTML = ''
  })

  it('refuses to start without a #root element', async () => {
    await expect(import('@/main')).rejects.toThrow('The page has no #root element')
    expect(dom.createRoot).not.toHaveBeenCalled()
  })

  it('mounts the app inside StrictMode into #root', async () => {
    document.body.innerHTML = '<div id="root"></div>'
    const { App } = await import('@/app/App')
    await import('@/main')

    expect(dom.createRoot).toHaveBeenCalledWith(document.getElementById('root'))
    const node = dom.render.mock.calls[0]?.[0]
    expect(isValidElement<{ children: ReactNode }>(node) && node.type).toBe(StrictMode)
    const child = isValidElement<{ children: ReactNode }>(node) ? node.props.children : null
    expect(isValidElement(child) && child.type).toBe(App)
  })
})
