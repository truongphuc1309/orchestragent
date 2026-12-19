import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RoleMenu } from '@/features/workspace/components/RoleMenu'
import type { Member, Role, Workspace } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { fail, fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { OTHER_MEMBER, SAMPLE_WORKSPACE } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { change: FakeMutation | null } = { change: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({ useChangeRole: () => state.change }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const LENA: Member = { ...OTHER_MEMBER }
let change: FakeMutation

beforeEach(() => {
  change = fakeMutation()
  state.change = change
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
})

function renderMenu(actor: Role, target: Role) {
  const workspace: Workspace = { ...SAMPLE_WORKSPACE, role: actor }
  render(<RoleMenu workspace={workspace} member={{ ...LENA, role: target }} />)
}

const open = () => userEvent.click(screen.getByRole('button', { name: 'Change role of Lena Kowalski' }))

describe('RoleMenu', () => {
  it('shows the role and, opened, the three roles with what each may do', async () => {
    renderMenu('owner', 'member')
    expect(screen.getByRole('button', { name: 'Change role of Lena Kowalski' })).toHaveTextContent('Member')
    await open()
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'OwnerManages everyone, including other owners.',
      'AdminManages members, statuses and projects; edits any agent.',
      'MemberWorks on issues and comments; manages own agents.',
    ])
    expect(screen.getByRole('menuitem', { name: /^Member/ })).toHaveAttribute('aria-current', 'true')
  })

  it('lets an owner give any role, and says so', async () => {
    renderMenu('owner', 'member')
    await open()
    await userEvent.click(screen.getByRole('menuitem', { name: /^Admin/ }))
    expect(change.mutate.mock.calls[0]?.[0]).toEqual({ userId: LENA.userId, role: 'admin' })
    succeed(change, { ...LENA, role: 'admin' })
    expect(toast.success).toHaveBeenCalledWith('Lena Kowalski is now an admin.')
  })

  it('lets an admin give only the member role', async () => {
    renderMenu('admin', 'member')
    await open()
    expect(screen.getByRole('menuitem', { name: /^Owner/ })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('menuitem', { name: /^Admin/ })).toHaveAttribute('aria-disabled', 'true')
  })

  it('does nothing when the current role is chosen', async () => {
    renderMenu('owner', 'member')
    await open()
    await userEvent.click(screen.getByRole('menuitem', { name: /^Member/ }))
    expect(change.mutate).not.toHaveBeenCalled()
  })

  it('says why the change was refused', async () => {
    renderMenu('owner', 'owner')
    await open()
    await userEvent.click(screen.getByRole('menuitem', { name: /^Member/ }))
    fail(change, new ApiError({ status: 409, code: 'member.last_owner', detail: 'A workspace needs an owner.' }))
    expect(toast.error).toHaveBeenCalledWith('A workspace needs an owner.')
  })

  it('works with the keyboard', async () => {
    renderMenu('owner', 'member')
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(change.mutate.mock.calls[0]?.[0]).toEqual({ userId: LENA.userId, role: 'admin' })
  })
})
