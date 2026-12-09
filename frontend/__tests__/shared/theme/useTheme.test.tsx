import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ThemeContext, type ThemeState } from '@/shared/theme/theme'
import { useTheme } from '@/shared/theme/useTheme'

function Probe() {
  const { theme, resolved } = useTheme()
  return (
    <span>
      {theme}/{resolved}
    </span>
  )
}

describe('useTheme', () => {
  it('returns the state of the nearest theme context', () => {
    const state: ThemeState = { theme: 'system', resolved: 'dark', setTheme: () => {} }
    render(
      <ThemeContext.Provider value={state}>
        <Probe />
      </ThemeContext.Provider>,
    )
    expect(screen.getByText('system/dark')).toBeInTheDocument()
  })

  it('fails loudly when used outside ThemeProvider', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Probe />)).toThrow('useTheme must be used inside ThemeProvider')
    quiet.mockRestore()
  })
})
