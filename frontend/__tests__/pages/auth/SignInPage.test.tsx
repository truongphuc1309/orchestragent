import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GoogleSignIn } from '@/features/auth'
import { SignInPage } from '@/pages/auth/SignInPage'

vi.mock('@/features/auth', () => ({ GoogleSignIn: vi.fn(() => <p>Google sign-in</p>) }))
vi.mock('@/shared/layouts/CardPage', () => ({
  CardPage: ({ width, children }: { width?: string; children: ReactNode }) => (
    <main data-width={width ?? 'sm'}>{children}</main>
  ),
}))

beforeEach(() => {
  vi.mocked(GoogleSignIn).mockClear()
})

function renderAt(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <SignInPage />
    </MemoryRouter>,
  )
}

describe('SignInPage', () => {
  it('shows Google sign-in in the 400 px card', () => {
    renderAt('/sign-in')
    expect(screen.getByRole('main')).toHaveAttribute('data-width', 'sm')
    expect(screen.getByRole('main')).toHaveTextContent('Google sign-in')
    expect(vi.mocked(GoogleSignIn).mock.calls[0]?.[0]).toEqual({ returnTo: null, error: null, notice: null })
  })

  it('passes on the page to come back to, the error and the notice from the URL', () => {
    renderAt('/sign-in?returnTo=%2Fdevice%3Fcode%3DWDJB-MJHT&error=cancelled&notice=signed_out')
    expect(vi.mocked(GoogleSignIn).mock.calls[0]?.[0]).toEqual({
      returnTo: '/device?code=WDJB-MJHT',
      error: 'cancelled',
      notice: 'signed_out',
    })
  })
})
