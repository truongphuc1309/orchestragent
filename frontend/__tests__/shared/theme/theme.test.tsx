import { render, screen } from '@testing-library/react'
import { useContext } from 'react'
import { describe, expect, it } from 'vitest'
import { media } from '../../setup'
import { readStoredTheme, systemTheme, THEME_STORAGE_KEY, ThemeContext } from '@/shared/theme/theme'

describe('readStoredTheme', () => {
  it('uses the key oa-theme, which index.html reads too', () => {
    expect(THEME_STORAGE_KEY).toBe('oa-theme')
  })

  it.each(['light', 'dark', 'system'])('returns the stored choice %s', (choice) => {
    localStorage.setItem(THEME_STORAGE_KEY, choice)
    expect(readStoredTheme()).toBe(choice)
  })

  it('falls back to system when nothing or an unknown value is stored', () => {
    expect(readStoredTheme()).toBe('system')
    localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    expect(readStoredTheme()).toBe('system')
  })
})

describe('systemTheme', () => {
  it('follows the operating system preference', () => {
    expect(systemTheme()).toBe('light')
    media.prefersDark = true
    expect(systemTheme()).toBe('dark')
  })
})

describe('ThemeContext', () => {
  it('holds nothing outside a provider', () => {
    function Probe() {
      return <span>{useContext(ThemeContext) === null ? 'empty' : 'filled'}</span>
    }
    render(<Probe />)
    expect(screen.getByText('empty')).toBeInTheDocument()
  })
})
