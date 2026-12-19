import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SignedInBar } from '@/features/auth/components/SignedInBar'
import { fakeMutation, fail, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_ME } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { me: { email: string } | undefined; signOut: FakeMutation | null } = { me: undefined, signOut: null }
  return holder
})

vi.mock('@/features/auth/hooks', () => ({
  useMe: () => ({ data: state.me }),
  useSignOut: () => state.signOut,
}))
vi.mock('@/shared/layouts/Logo', () => ({ Logo: () => <span>Logo</span> }))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

let signOut: FakeMutation

beforeEach(() => {
  signOut = fakeMutation()
  state.signOut = signOut
  state.me = SAMPLE_ME
  vi.mocked(toast.error).mockClear()
})

describe('SignedInBar', () => {
  it('shows the logo and the address the person is signed in with', () => {
    render(<SignedInBar />)
    expect(screen.getByText('Logo')).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Signed in as ana@acme.dev')
  })

  it('signs out, and says when that failed', async () => {
    render(<SignedInBar />)
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut.mutate).toHaveBeenCalledOnce()
    fail(signOut, new Error('down'))
    expect(toast.error).toHaveBeenCalledWith('Could not sign out. Try again in a moment.')
  })

  it('shows only the logo until the person is known', () => {
    state.me = undefined
    render(<SignedInBar />)
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
  })
})
