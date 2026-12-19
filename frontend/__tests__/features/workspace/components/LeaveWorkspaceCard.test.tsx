import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LeaveWorkspaceCard } from '@/features/workspace/components/LeaveWorkspaceCard'
import type { Workspace } from '@/features/workspace/schemas'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_WORKSPACE } from '../../../support/samples'
import { Where } from '../../../support/where'

const state = vi.hoisted(() => {
  const holder: { leave: FakeMutation | null } = { leave: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({ useLeaveWorkspace: () => state.leave }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const ACME: Workspace = { ...SAMPLE_WORKSPACE }
let leave: FakeMutation

beforeEach(() => {
  leave = fakeMutation()
  state.leave = leave
  vi.mocked(toast.success).mockClear()
})

function renderCard(lastOwner: boolean) {
  render(
    <MemoryRouter initialEntries={['/w/acme/settings/members']}>
      <LeaveWorkspaceCard workspace={ACME} lastOwner={lastOwner} />
      <Where />
    </MemoryRouter>,
  )
}

describe('LeaveWorkspaceCard', () => {
  it('explains leaving', () => {
    renderCard(false)
    expect(screen.getByText('You lose access to Acme at once. You can come back only with a new invitation.')).toBeInTheDocument()
  })

  it('asks, leaves and goes to the start page', async () => {
    renderCard(false)
    await userEvent.click(screen.getByRole('button', { name: 'Leave workspace' }))
    const dialog = screen.getByRole('dialog', { name: 'Leave Acme?' })
    expect(dialog).toHaveAccessibleDescription(
      'You lose access to Acme at once, and your machines stop taking runs for it. You can come back only with a new invitation. Your issues, comments and agents stay in the workspace.',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Leave workspace' }))
    expect(leave.mutate).toHaveBeenCalledOnce()
    succeed(leave, undefined)
    expect(toast.success).toHaveBeenCalledWith('You left Acme.')
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/)
  })

  it('tells the last owner why they cannot leave', async () => {
    renderCard(true)
    await userEvent.click(screen.getByRole('button', { name: 'Leave workspace' }))
    const dialog = screen.getByRole('dialog', { name: 'Leave Acme?' })
    expect(within(dialog).getByText('You are the only owner of Acme. Make another member an owner first, then leave.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Leave workspace' })).toBeDisabled()
  })
})
