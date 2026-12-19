import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountMenu } from '@/features/auth/components/AccountMenu'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { SAMPLE_ME } from '../../../support/samples'

type MeData = typeof SAMPLE_ME

const state = vi.hoisted(() => {
  const holder: {
    me: MeData | undefined
    mutate: ReturnType<typeof vi.fn>
    isPending: boolean
    resolved: string
    setTheme: ReturnType<typeof vi.fn>
  } = { me: undefined, mutate: vi.fn(), isPending: false, resolved: 'light', setTheme: vi.fn() }
  return holder
})

vi.mock('@/features/auth/hooks', () => ({
  useMe: () => ({ data: state.me }),
  useSignOut: () => ({ mutate: state.mutate, isPending: state.isPending }),
}))
vi.mock('@/shared/theme/useTheme', () => ({
  useTheme: () => ({ theme: 'system', resolved: state.resolved, setTheme: state.setTheme }),
}))
vi.mock('@/shared/components/UserAvatar', () => ({
  UserAvatar: vi.fn(({ name }: { name: string }) => <span>Avatar {name}</span>),
}))

beforeEach(() => {
  state.me = SAMPLE_ME
  state.mutate = vi.fn()
  state.isPending = false
  state.resolved = 'light'
  state.setTheme = vi.fn()
  vi.mocked(UserAvatar).mockClear()
})

function Address() {
  return <p>At {useLocation().pathname}</p>
}

function renderMenu() {
  return render(
    <MemoryRouter initialEntries={['/w/acme/issues']}>
      <AccountMenu
        workspaceName="Acme"
        roleLabel="Owner"
        profileHref="/w/acme/settings/profile"
        settingsHref="/w/acme/settings"
      />
      <Address />
    </MemoryRouter>,
  )
}

async function openMenu() {
  renderMenu()
  await userEvent.click(screen.getByRole('button', { name: 'Account menu' }))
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
    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveTextContent('Avatar Ana Silva')
    expect(vi.mocked(UserAvatar).mock.calls[0]?.[0]).toEqual({ name: 'Ana Silva', imageUrl: SAMPLE_ME.avatarUrl, size: 28 })
  })

  it('says who is signed in, with which role in which workspace', async () => {
    const menu = await openMenu()
    expect(menu).toHaveTextContent('Ana Silva')
    expect(menu).toHaveTextContent('ana@acme.dev')
    expect(menu).toHaveTextContent('Owner')
    expect(menu).toHaveTextContent('Acme workspace')
    expect(vi.mocked(UserAvatar).mock.calls.at(-1)?.[0]).toMatchObject({ size: 36 })
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Profile',
      'Settings',
      'Dark theme',
      'Sign out',
    ])
  })

  it.each([
    ['Profile', 'At /w/acme/settings/profile'],
    ['Settings', 'At /w/acme/settings'],
  ])('opens %s', async (name, address) => {
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name }))
    expect(screen.getByText(address)).toBeInTheDocument()
  })

  it.each([
    ['light', 'Dark theme', 'dark'],
    ['dark', 'Light theme', 'light'],
  ])('in the %s theme offers "%s"', async (resolved, name, next) => {
    state.resolved = resolved
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name }))
    expect(state.setTheme).toHaveBeenCalledWith(next)
  })

  it('signs out with the keyboard only', async () => {
    renderMenu()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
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
