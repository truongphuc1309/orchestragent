import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProfilePage } from '@/pages/profile/ProfilePage'
import { ApiError } from '@/shared/api/errors'
import { SAMPLE_ME } from '../../support/samples'

type MeQuery = { data: typeof SAMPLE_ME | undefined; isPending: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: { me: MeQuery; refetch: ReturnType<typeof vi.fn> } = {
    me: { data: undefined, isPending: true, error: null },
    refetch: vi.fn(),
  }
  return holder
})

vi.mock('@/features/auth', () => ({
  AccountMenu: () => <button type="button">Account</button>,
  useMe: () => ({ ...state.me, refetch: state.refetch }),
}))
vi.mock('@/features/profile', () => ({
  AvatarField: ({ me }: { me: { displayName: string } }) => <p>Avatar of {me.displayName}</p>,
  ProfileForm: ({ me }: { me: { email: string } }) => <p>Form of {me.email}</p>,
  DeleteAccountSection: () => <p>Delete section</p>,
}))
vi.mock('@/shared/layouts/Logo', () => ({ Logo: () => <span>Logo</span> }))

beforeEach(() => {
  state.me = { data: SAMPLE_ME, isPending: false, error: null }
  state.refetch = vi.fn()
})

function renderPage() {
  render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>,
  )
}

describe('ProfilePage', () => {
  it('puts the picture, the form and the delete section together', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Profile' })).toBeInTheDocument()
    expect(screen.getByText('Avatar of Ana Silva')).toBeInTheDocument()
    expect(screen.getByText('Form of ana@acme.dev')).toBeInTheDocument()
    expect(screen.getByText('Delete section')).toBeInTheDocument()
  })

  it('has the account menu and a way back to the start page', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start page' })).toHaveAttribute('href', '/')
  })

  it('shows no form while the profile loads', () => {
    state.me = { data: undefined, isPending: true, error: null }
    renderPage()
    expect(screen.getByRole('status', { name: 'Loading your profile' })).toBeInTheDocument()
    expect(screen.queryByText(/^Form of/)).not.toBeInTheDocument()
  })

  it.each([
    [new ApiError({ status: 0 }), 'Orchestragent is temporarily unavailable. Try again in a moment.'],
    [new ApiError({ status: 500 }), 'Could not load your profile.'],
  ])('shows an error with a way to try again, and no form', async (error, message) => {
    state.me = { data: undefined, isPending: false, error }
    renderPage()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByText(/^Form of/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })

  it('keeps the form when only a later refresh failed', () => {
    state.me = { data: SAMPLE_ME, isPending: false, error: new ApiError({ status: 503 }) }
    renderPage()
    expect(screen.getByText('Form of ana@acme.dev')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
