import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountMenu } from '@/features/auth/components/AccountMenu'
import { useMe, useSignOut } from '@/features/auth/hooks'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { SAMPLE_ME } from '../../../support/samples'

type MeData = typeof SAMPLE_ME

const state = vi.hoisted(() => {
  const holder: { me: MeData | undefined; mutate: ReturnType<typeof vi.fn>; isPending: boolean } = {
    me: undefined,
    mutate: vi.fn(),
    isPending: false,
  }
  return holder
})

vi.mock('@/features/auth/hooks', () => ({
  useMe: vi.fn(() => ({ data: state.me })),
  useSignOut: vi.fn(() => ({ mutate: state.mutate, isPending: state.isPending })),
}))
vi.mock('@/shared/components/UserAvatar', () => ({
  UserAvatar: vi.fn(({ name }: { name: string }) => <span>Avatar {name}</span>),
}))

beforeEach(() => {
  state.me = SAMPLE_ME
  state.mutate = vi.fn()
  state.isPending = false
  vi.mocked(useMe).mockClear()
  vi.mocked(useSignOut).mockClear()
})

function Address() {
  return <p>At {useLocation().pathname}</p>
}

function renderMenu() {
  return render(
    <MemoryRouter>
      <AccountMenu />
      <Address />
    </MemoryRouter>,
  )
}

async function openMenu() {
  renderMenu()
  await userEvent.click(screen.getByRole('button', { name: 'Account: Ana Silva' }))
  return screen.getByRole('menu')
}

describe('AccountMenu', () => {
  it('draws nothing until the session is known', () => {
    state.me = undefined
    renderMenu()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the avatar of the signed-in person', () => {
    renderMenu()
    expect(screen.getByRole('button', { name: 'Account: Ana Silva' })).toHaveTextContent('Avatar Ana Silva')
    expect(vi.mocked(UserAvatar).mock.calls[0]?.[0]).toEqual({
      name: 'Ana Silva',
      imageUrl: SAMPLE_ME.avatarUrl,
      size: 24,
    })
  })

  it('opens the profile', async () => {
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Profile' }))
    expect(screen.getByText('At /profile')).toBeInTheDocument()
  })

  it('shows the signed-in email in the menu', async () => {
    const menu = await openMenu()
    expect(menu).toHaveTextContent('Signed in as')
    expect(menu).toHaveTextContent('ana@acme.dev')
  })

  it('signs out from the menu', async () => {
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(state.mutate).toHaveBeenCalledOnce()
  })

  it('says so when signing out failed', async () => {
    const error = vi.spyOn(toast, 'error')
    state.mutate = vi.fn((_vars: unknown, options?: { onError?: () => void }) => options?.onError?.())
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(error).toHaveBeenCalledWith('Could not sign out. Try again in a moment.')
    error.mockRestore()
  })

  it('cannot sign out twice at once', async () => {
    state.isPending = true
    await openMenu()
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveAttribute('data-disabled')
  })
})
