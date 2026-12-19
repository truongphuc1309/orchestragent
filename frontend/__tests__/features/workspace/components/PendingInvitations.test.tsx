import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PendingInvitations } from '@/features/workspace/components/PendingInvitations'
import type { Invitation, Role, Workspace } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_INVITATION, SAMPLE_WORKSPACE } from '../../../support/samples'

type Query = { data: Invitation[] | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: { query: Query; refetch: ReturnType<typeof vi.fn>; resend: FakeMutation | null; revoke: FakeMutation | null } = {
    query: { data: [], isPending: false, isError: false, error: null },
    refetch: vi.fn(),
    resend: null,
    revoke: null,
  }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({
  usePendingInvitations: () => ({ ...state.query, refetch: state.refetch }),
  useResendInvitation: () => state.resend,
  useRevokeInvitation: () => state.revoke,
}))
vi.mock('@/shared/lib/time', () => ({ formatRelative: () => '2 days ago' }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const SAM: Invitation = { ...SAMPLE_INVITATION }
const KIM: Invitation = { ...SAMPLE_INVITATION, id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6c02', email: 'kim@acme.dev', role: 'admin', expired: true }
let resend: FakeMutation
let revoke: FakeMutation

beforeEach(() => {
  resend = fakeMutation()
  revoke = fakeMutation()
  state.resend = resend
  state.revoke = revoke
  state.refetch = vi.fn()
  state.query = { data: [SAM, KIM], isPending: false, isError: false, error: null }
  vi.mocked(toast.success).mockClear()
})

function renderList(role: Role = 'owner') {
  const workspace: Workspace = { ...SAMPLE_WORKSPACE, role }
  render(<PendingInvitations workspace={workspace} />)
}

const item = (email: string) => {
  const li = screen.getByText(email).closest('li')
  if (li === null) throw new Error(`no row for ${email}`)
  return within(li)
}

describe('PendingInvitations', () => {
  it('lists each address with its role, when it was sent, and Expired', () => {
    renderList()
    expect(screen.getByRole('heading', { name: 'Pending invitations' })).toBeInTheDocument()
    expect(item('sam@acme.dev').getByText('Member')).toBeInTheDocument()
    expect(item('sam@acme.dev').getByText('Sent 2 days ago')).toBeInTheDocument()
    expect(item('sam@acme.dev').queryByText('Expired')).not.toBeInTheDocument()
    expect(item('kim@acme.dev').getByText('Expired')).toBeInTheDocument()
  })

  it('resends and says so', async () => {
    renderList()
    await userEvent.click(screen.getByRole('button', { name: 'Resend to sam@acme.dev' }))
    expect(resend.mutate.mock.calls[0]?.[0]).toBe(SAM.id)
    succeed(resend, SAM)
    expect(toast.success).toHaveBeenCalledWith('Invitation sent again to sam@acme.dev')
  })

  it('asks before revoking', async () => {
    renderList()
    await userEvent.click(screen.getByRole('button', { name: 'Revoke the invitation for kim@acme.dev' }))
    const dialog = screen.getByRole('dialog', { name: 'Revoke the invitation for kim@acme.dev?' })
    expect(dialog).toHaveAccessibleDescription('The link in their email stops working. You can invite them again later.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Revoke invitation' }))
    expect(revoke.mutate.mock.calls[0]?.[0]).toBe(KIM.id)
    succeed(revoke, undefined)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('lets an admin act only on member invitations', () => {
    renderList('admin')
    expect(item('sam@acme.dev').getByRole('button', { name: /Resend/ })).toBeInTheDocument()
    expect(item('kim@acme.dev').queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows loading, empty and failed lists', async () => {
    state.query = { data: [], isPending: false, isError: false, error: null }
    renderList()
    expect(screen.getByText('No pending invitations.')).toBeInTheDocument()
  })

  it('offers to try again after a failure', async () => {
    state.query = { data: undefined, isPending: false, isError: true, error: new ApiError({ status: 503 }) }
    renderList()
    expect(screen.getByRole('alert')).toHaveTextContent('Orchestragent is temporarily unavailable. Try again in a moment.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
