import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InvitationPicker } from '@/features/workspace/components/InvitationPicker'
import type { InvitationPage } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, type FakeMutation } from '../../../support/mutation'
import { OTHER_WORKSPACE, SAMPLE_INVITATION_PAGE, SAMPLE_WORKSPACE } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { accept: FakeMutation | null } = { accept: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({ useAcceptInvitation: () => state.accept }))
vi.mock('@/features/workspace/components/WorkspaceAvatar', () => ({ WorkspaceAvatar: () => null }))

const ACME: InvitationPage = { ...SAMPLE_INVITATION_PAGE, role: 'admin' }
const NINE: InvitationPage = {
  ...SAMPLE_INVITATION_PAGE,
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6c02',
  workspaceId: OTHER_WORKSPACE.id,
  workspaceKey: 'SN',
  workspaceName: 'Studio Nine',
  inviterName: 'Minh Tran',
  memberCount: 1,
}

let accept: FakeMutation

beforeEach(() => {
  accept = fakeMutation()
  state.accept = accept
})

const card = (name: RegExp) => screen.getByRole('button', { name })
const join = () => screen.getByRole('button', { name: /^(Join|Select)/ })

describe('InvitationPicker', () => {
  it('shows each invitation with who invited, the role and the members; the first one picked', () => {
    render(<InvitationPicker invitations={[ACME, NINE]} onJoined={vi.fn()} onCreate={vi.fn()} />)
    expect(card(/^Acme/)).toHaveTextContent('AcmeInvited by Ana Silva as Admin. 12 members.')
    expect(card(/^Studio Nine/)).toHaveTextContent('Invited by Minh Tran as Member. 1 member.')
    expect(card(/^Acme/)).toHaveAttribute('aria-pressed', 'true')
    expect(card(/^Studio Nine/)).toHaveAttribute('aria-pressed', 'false')
    expect(join()).toHaveTextContent('Join Acme')
  })

  it('names the button after what is picked', async () => {
    render(<InvitationPicker invitations={[ACME, NINE]} onJoined={vi.fn()} onCreate={vi.fn()} />)
    await userEvent.click(card(/^Studio Nine/))
    expect(join()).toHaveTextContent('Join 2 workspaces')
    await userEvent.click(card(/^Acme/))
    await userEvent.click(card(/^Studio Nine/))
    expect(join()).toHaveTextContent('Select a workspace to join')
    expect(join()).toBeDisabled()
  })

  it('joins every picked workspace, one after the other, then hands them on', async () => {
    accept.mutateAsync.mockResolvedValueOnce(SAMPLE_WORKSPACE).mockResolvedValueOnce(OTHER_WORKSPACE)
    const onJoined = vi.fn()
    render(<InvitationPicker invitations={[ACME, NINE]} onJoined={onJoined} onCreate={vi.fn()} />)
    await userEvent.click(card(/^Studio Nine/))
    await userEvent.click(join())
    expect(accept.mutateAsync.mock.calls).toEqual([[ACME.id], [NINE.id]])
    expect(onJoined).toHaveBeenCalledWith([SAMPLE_WORKSPACE, OTHER_WORKSPACE])
  })

  it('says which one could not be joined and keeps it picked', async () => {
    accept.mutateAsync
      .mockResolvedValueOnce(SAMPLE_WORKSPACE)
      .mockRejectedValueOnce(new ApiError({ status: 409, code: 'invitation.expired', detail: 'This invitation has expired.' }))
    const onJoined = vi.fn()
    render(<InvitationPicker invitations={[ACME, NINE]} onJoined={onJoined} onCreate={vi.fn()} />)
    await userEvent.click(card(/^Studio Nine/))
    await userEvent.click(join())
    expect(screen.getByRole('alert')).toHaveTextContent('Could not join Studio Nine. This invitation has expired.')
    expect(onJoined).not.toHaveBeenCalled()
    expect(card(/^Studio Nine/)).toHaveAttribute('aria-pressed', 'true')
    expect(card(/^Acme/)).toHaveAttribute('aria-pressed', 'false')
  })

  it('offers to create a workspace instead', async () => {
    const onCreate = vi.fn()
    render(<InvitationPicker invitations={[ACME]} onJoined={vi.fn()} onCreate={onCreate} />)
    expect(screen.getByText('or')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create a new workspace' }))
    expect(onCreate).toHaveBeenCalledOnce()
  })
})
