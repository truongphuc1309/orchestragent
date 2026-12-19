import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RequireAuth } from '@/app/layouts/RequireAuth'
import { ApiError } from '@/shared/api/errors'

type MeState = { isPending: boolean; isError: boolean; error: unknown; refetch: () => void }

const state = vi.hoisted(() => {
  const holder: { me: MeState } = { me: { isPending: true, isError: false, error: null, refetch: () => {} } }
  return holder
})

vi.mock('@/features/auth', () => ({ useMe: () => state.me }))

function SignIn() {
  const location = useLocation()
  return <p>Sign-in page {location.pathname + location.search}</p>
}

function renderAt(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route element={<RequireAuth />}>
          <Route path="/w/:slug/issues/:key" element={<p>Issue page</p>} />
          <Route path="/device" element={<p>Device page</p>} />
        </Route>
        <Route path="/sign-in" element={<SignIn />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  state.me = { isPending: false, isError: false, error: null, refetch: vi.fn() }
})

describe('RequireAuth', () => {
  it('shows the requested page to a signed-in person', () => {
    renderAt('/w/acme/issues/WEB-12')
    expect(screen.getByText('Issue page')).toBeInTheDocument()
  })

  it('waits for the session before showing anything', () => {
    state.me = { ...state.me, isPending: true }
    renderAt('/w/acme/issues/WEB-12')
    expect(screen.getByText('Loading')).toBeInTheDocument()
    expect(screen.queryByText('Issue page')).not.toBeInTheDocument()
  })

  it('sends a signed-out person to sign-in, keeping the requested page', () => {
    state.me = { ...state.me, isError: true, error: new ApiError({ status: 401, code: 'auth.unauthenticated' }) }
    renderAt('/w/acme/issues/WEB-12')
    expect(screen.getByText('Sign-in page /sign-in?returnTo=%2Fw%2Facme%2Fissues%2FWEB-12')).toBeInTheDocument()
  })

  it('keeps the query of the requested page (the device code)', () => {
    state.me = { ...state.me, isError: true, error: new ApiError({ status: 401, code: 'auth.unauthenticated' }) }
    renderAt('/device?code=WDJB-MJHT')
    expect(screen.getByText('Sign-in page /sign-in?returnTo=%2Fdevice%3Fcode%3DWDJB-MJHT')).toBeInTheDocument()
  })

  it('does not sign anyone out when the server is unavailable, and offers to try again', async () => {
    state.me = { ...state.me, isError: true, error: new ApiError({ status: 503, code: 'auth.unavailable' }) }
    renderAt('/device?code=WDJB-MJHT')
    expect(screen.queryByText(/Sign-in page/)).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Orchestragent is temporarily unavailable. Try again in a moment.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.me.refetch).toHaveBeenCalledOnce()
  })

  it('shows another failure as an error, not as signed out', () => {
    state.me = { ...state.me, isError: true, error: new Error('wrong shape') }
    renderAt('/device')
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your account.')
    expect(screen.queryByText(/Sign-in page/)).not.toBeInTheDocument()
  })
})
