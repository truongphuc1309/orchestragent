import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import { listen, server, unhandledRequests } from './support/server'

// jsdom lacks a few browser APIs that Radix UI and sonner touch.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub

/** Tests can flip this to pretend the operating system is in dark mode. */
export const media = { prefersDark: false }

window.matchMedia = (query: string): MediaQueryList => ({
  matches: query.includes('dark') ? media.prefersDark : false,
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
})

Element.prototype.scrollIntoView = () => {}
Element.prototype.hasPointerCapture = () => false
Element.prototype.releasePointerCapture = () => {}

beforeAll(() => {
  listen()
})

afterAll(() => {
  server.close()
})

beforeEach(() => {
  unhandledRequests.length = 0
  localStorage.clear()
  media.prefersDark = false
  document.documentElement.className = ''
  // Toasts live in a global store, so one still on screen from the previous test would show up in this one.
  toast.dismiss()
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  // A request the test did not declare is a failure, even when the code under test swallowed the error.
  const unhandled = unhandledRequests.splice(0)
  if (unhandled.length > 0) throw new Error('Requests without a handler:\n' + unhandled.join('\n'))
})
