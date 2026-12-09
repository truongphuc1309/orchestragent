import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useContext } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { media } from '../../setup'
import { THEME_STORAGE_KEY, ThemeContext } from '@/shared/theme/theme'
import { ThemeProvider } from '@/shared/theme/ThemeProvider'

/** Reads the context directly, so this test does not depend on useTheme. */
function Probe() {
  const state = useContext(ThemeContext)
  if (!state) return <span>no provider</span>
  return (
    <div>
      <span>
        {state.theme}/{state.resolved}
      </span>
      <button type="button" onClick={() => state.setTheme('dark')}>
        Dark
      </button>
      <button type="button" onClick={() => state.setTheme('light')}>
        Light
      </button>
      <button type="button" onClick={() => state.setTheme('system')}>
        System
      </button>
    </div>
  )
}

function renderProvider() {
  return render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  )
}

/** A matchMedia whose "change" listeners the test can call, to play the operating system switching theme. */
function controllableMedia() {
  const listeners = new Set<() => void>()
  const query = {
    matches: false,
    addEventListener: vi.fn((_type: string, listener: () => void) => listeners.add(listener)),
    removeEventListener: vi.fn((_type: string, listener: () => void) => listeners.delete(listener)),
  }
  const original = window.matchMedia
  window.matchMedia = (q: string): MediaQueryList => ({
    ...original(q),
    get matches() {
      return query.matches
    },
    addEventListener: query.addEventListener,
    removeEventListener: query.removeEventListener,
  })
  return {
    query,
    listeners,
    switchTo(dark: boolean) {
      query.matches = dark
      for (const listener of listeners) listener()
    },
    restore() {
      window.matchMedia = original
    },
  }
}

describe('ThemeProvider', () => {
  it('follows the system by default', () => {
    media.prefersDark = true
    renderProvider()
    expect(screen.getByText('system/dark')).toBeInTheDocument()
    expect(document.documentElement).toHaveClass('dark')
  })

  it('switches the dark class on <html> and remembers the choice', async () => {
    renderProvider()
    expect(document.documentElement).not.toHaveClass('dark')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByText('dark/dark')).toBeInTheDocument()
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    await userEvent.click(screen.getByRole('button', { name: 'Light' }))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })

  it('starts from the stored choice and ignores a stored value it does not know', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    const { unmount } = renderProvider()
    expect(screen.getByText('dark/dark')).toBeInTheDocument()
    unmount()
    localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    renderProvider()
    expect(screen.getByText('system/light')).toBeInTheDocument()
  })

  it('follows the operating system when it changes while the choice is system', () => {
    const os = controllableMedia()
    try {
      renderProvider()
      act(() => os.switchTo(true))
      expect(screen.getByText('system/dark')).toBeInTheDocument()
      expect(document.documentElement).toHaveClass('dark')
    } finally {
      os.restore()
    }
  })

  it('ignores the operating system while the user chose a theme', async () => {
    const os = controllableMedia()
    try {
      renderProvider()
      await userEvent.click(screen.getByRole('button', { name: 'Light' }))
      act(() => os.switchTo(true))
      expect(screen.getByText('light/light')).toBeInTheDocument()
      expect(document.documentElement).not.toHaveClass('dark')
    } finally {
      os.restore()
    }
  })

  it('stops listening to the operating system when it unmounts', () => {
    const os = controllableMedia()
    try {
      const { unmount } = renderProvider()
      expect(os.listeners.size).toBe(1)
      unmount()
      expect(os.listeners.size).toBe(0)
    } finally {
      os.restore()
    }
  })
})
