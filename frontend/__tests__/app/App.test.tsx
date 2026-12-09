import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import type { ToasterProps } from 'sonner'
import { describe, expect, it, vi } from 'vitest'
import { App } from '@/app/App'

vi.mock('@/app/routes', () => ({ routes: [{ path: '*', Component: () => <p>Route content</p> }] }))
vi.mock('@/shared/theme/ThemeProvider', () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => <div data-testid="theme-provider">{children}</div>,
}))
vi.mock('@/shared/theme/useTheme', () => ({
  useTheme: () => ({ theme: 'dark', resolved: 'dark', setTheme: () => {} }),
}))
vi.mock('@/shared/ui/tooltip', () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => <div data-testid="tooltip-provider">{children}</div>,
}))
vi.mock('@/shared/ui/sonner', () => ({
  Toaster: ({ theme, position }: ToasterProps) => <div data-testid="toaster" data-theme={theme} data-position={position} />,
}))

describe('App', () => {
  it('renders the current route inside the theme and tooltip providers', () => {
    render(<App />)
    const route = screen.getByText('Route content')
    expect(screen.getByTestId('tooltip-provider')).toContainElement(route)
    expect(screen.getByTestId('theme-provider')).toContainElement(screen.getByTestId('tooltip-provider'))
  })

  it('gives the toaster the resolved theme and puts it at the bottom right', () => {
    render(<App />)
    const toaster = screen.getByTestId('toaster')
    expect(toaster).toHaveAttribute('data-theme', 'dark')
    expect(toaster).toHaveAttribute('data-position', 'bottom-right')
    expect(screen.getByTestId('theme-provider')).toContainElement(toaster)
  })
})
