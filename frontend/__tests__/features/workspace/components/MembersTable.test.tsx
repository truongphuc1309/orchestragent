import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MembersTable } from '@/features/workspace/components/MembersTable'
import type { Member, Role, Workspace } from '@/features/workspace/schemas'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { OTHER_MEMBER, SAMPLE_MEMBER, SAMPLE_ME, SAMPLE_WORKSPACE } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { remove: FakeMutation | null } = { remove: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({ useRemoveMember: () => state.remove }))
vi.mock('@/features/workspace/components/RoleMenu', () => ({
  RoleMenu: ({ member }: { member: Member }) => <span>role menu of {member.displayName}</span>,
}))
vi.mock('@/shared/components/UserAvatar', () => ({ UserAvatar: () => null }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const ANA: Member = { ...SAMPLE_MEMBER }
const person = (n: number, role: Role): Member => ({
  ...OTHER_MEMBER,
  userId: `0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6b1${n}`,
  displayName: `Person ${role}`,
  email: `${role}@acme.dev`,
  role,
})
const OWNER = person(1, 'owner')
const ADMIN = person(2, 'admin')
const MEMBER = person(3, 'member')

let remove: FakeMutation

beforeEach(() => {
  remove = fakeMutation()
  state.remove = remove
  vi.mocked(toast.success).mockClear()
})

function renderTable(actor: Role) {
  const workspace: Workspace = { ...SAMPLE_WORKSPACE, role: actor }
  render(<MembersTable workspace={workspace} members={[{ ...ANA, role: actor }, OWNER, ADMIN, MEMBER]} meId={SAMPLE_ME.id} />)
}

/** The row of a member, found by the name shown in bold. */
function row(name: string) {
  const tr = screen.getByText(name, { selector: '.font-semibold' }).closest('tr')
  if (tr === null) throw new Error(`no row for ${name}`)
  return within(tr)
}

describe('MembersTable', () => {
  it('lists name, email, role and the day each joined, the signed-in person marked', () => {
    renderTable('member')
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Email', 'Role', 'Joined', 'Actions'])
    expect(row('Ana Silva').getByText('(you)')).toBeInTheDocument()
    expect(row('Person admin').getAllByText('admin@acme.dev')[0]).toBeInTheDocument()
  })

  // Each row of the permissions truth table, as the table shows it.
  it.each([
    ['owner', { owner: [true, true], admin: [true, true], member: [true, true] }],
    // An admin may only give the member role, so a member's role cannot change: no menu, only Remove.
    ['admin', { owner: [false, false], admin: [false, false], member: [false, true] }],
    ['member', { owner: [false, false], admin: [false, false], member: [false, false] }],
  ] as const)('as %s, offers the role menu and Remove only where allowed', (actor, table) => {
    renderTable(actor)
    for (const target of ['owner', 'admin', 'member'] as const) {
      const [menu, removable] = table[target]
      const r = row(`Person ${target}`)
      expect(r.queryByText(`role menu of Person ${target}`) !== null).toBe(menu)
      expect(r.queryByRole('button', { name: `Remove Person ${target}` }) !== null).toBe(removable)
    }
  })

  it('never offers anything on the own row', () => {
    renderTable('owner')
    expect(row('Ana Silva').queryByText(/role menu/)).not.toBeInTheDocument()
    expect(row('Ana Silva').queryByRole('button')).not.toBeInTheDocument()
    expect(row('Ana Silva').getByText('Owner')).toBeInTheDocument()
  })

  it('asks before removing, then removes and says so', async () => {
    renderTable('owner')
    await userEvent.click(screen.getByRole('button', { name: 'Remove Person member' }))
    const dialog = screen.getByRole('dialog', { name: 'Remove Person member from Acme?' })
    expect(dialog).toHaveAccessibleDescription(
      'Person loses access to Acme at once, and their machines stop taking runs for it. Their issues, comments and agents stay. Issues assigned to them stay assigned until someone changes them.',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove member' }))
    expect(remove.mutate.mock.calls[0]?.[0]).toBe(MEMBER.userId)
    succeed(remove, undefined)
    expect(toast.success).toHaveBeenCalledWith('Person member was removed from Acme.')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('removes nobody when cancelled', async () => {
    renderTable('owner')
    await userEvent.click(screen.getByRole('button', { name: 'Remove Person admin' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(remove.mutate).not.toHaveBeenCalled()
  })
})
