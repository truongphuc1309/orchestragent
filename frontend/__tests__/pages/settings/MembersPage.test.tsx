import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Member, Role, Workspace } from '@/features/workspace'
import { MembersPage } from '@/pages/settings/MembersPage'
import { ApiError } from '@/shared/api/errors'
import { OTHER_MEMBER, SAMPLE_ME, SAMPLE_MEMBER, SAMPLE_WORKSPACE } from '../../support/samples'

type Query = { data: Member[] | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: {
    workspace: Workspace | null
    me: { id: string } | undefined
    query: Query
    refetch: ReturnType<typeof vi.fn>
    leave: { lastOwner: boolean } | null
  } = { workspace: null, me: undefined, query: { data: undefined, isPending: true, isError: false, error: null }, refetch: vi.fn(), leave: null }
  return holder
})

vi.mock('@/features/auth', () => ({ useMe: () => ({ data: state.me }) }))
vi.mock('@/features/workspace', () => ({
  canManageInvitations: (role: string) => role !== 'member',
  useCurrentWorkspace: () => state.workspace,
  useMembers: () => ({ ...state.query, refetch: state.refetch }),
  MembersTable: ({ members, meId }: { members: Member[]; meId: string }) => (
    <p>
      Table of {members.length} for {meId}
    </p>
  ),
  InviteForm: () => <p>Invite form</p>,
  PendingInvitations: () => <p>Pending list</p>,
  LeaveWorkspaceCard: (props: { lastOwner: boolean }) => {
    state.leave = props
    return <p>Leave card</p>
  },
}))

beforeEach(() => {
  state.workspace = { ...SAMPLE_WORKSPACE }
  state.me = SAMPLE_ME
  state.query = { data: [{ ...SAMPLE_MEMBER }, { ...OTHER_MEMBER }], isPending: false, isError: false, error: null }
  state.refetch = vi.fn()
  state.leave = null
})

function asRole(role: Role) {
  state.workspace = { ...SAMPLE_WORKSPACE, role }
}

describe('MembersPage', () => {
  it('shows the table, the invite form, the pending list and the leave card to an owner', () => {
    render(<MembersPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Members' })).toBeInTheDocument()
    expect(screen.getByText(`Table of 2 for ${SAMPLE_ME.id}`)).toBeInTheDocument()
    expect(screen.getByText('Invite form')).toBeInTheDocument()
    expect(screen.getByText('Pending list')).toBeInTheDocument()
    expect(screen.getByText('Leave card')).toBeInTheDocument()
  })

  it('shows a member the note instead of the invitations', () => {
    asRole('member')
    render(<MembersPage />)
    expect(screen.getByText('Only owners and admins can invite people, change roles and remove members.')).toBeInTheDocument()
    expect(screen.queryByText('Invite form')).not.toBeInTheDocument()
    expect(screen.queryByText('Pending list')).not.toBeInTheDocument()
  })

  it.each([
    ['the only owner', 'owner', ['owner', 'member'], true],
    ['one of two owners', 'owner', ['owner', 'owner'], false],
    ['an admin', 'admin', ['owner', 'admin'], false],
  ] as const)('tells the leave card whether the person is the last owner: %s', (_who, role, roles, lastOwner) => {
    asRole(role)
    state.query.data = roles.map((r, i) => ({ ...OTHER_MEMBER, userId: `0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6b2${i}`, role: r }))
    render(<MembersPage />)
    expect(state.leave).toEqual({ workspace: state.workspace, lastOwner })
  })

  it('waits for the members and the person', () => {
    state.me = undefined
    render(<MembersPage />)
    expect(screen.getByRole('status', { name: 'Loading the members' })).toBeInTheDocument()
  })

  it.each([
    [new ApiError({ status: 503 }), 'Orchestragent is temporarily unavailable. Try again in a moment.'],
    [new ApiError({ status: 500 }), 'Could not load the members.'],
  ])('offers to try again when the members cannot load', async (error, message) => {
    state.query = { data: undefined, isPending: false, isError: true, error }
    render(<MembersPage />)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
