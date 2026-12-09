import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach } from 'vitest'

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

beforeEach(() => {
  localStorage.clear()
  media.prefersDark = false
  document.documentElement.className = ''
  // Toasts live in a global store, so one still on screen from the previous test would show up in this one.
  toast.dismiss()
})

afterEach(() => {
  cleanup()
})
