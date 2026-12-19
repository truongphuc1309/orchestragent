import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InviteForm } from '@/features/workspace/components/InviteForm'
import type { Member, Role, Workspace } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { fail, fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { OTHER_MEMBER, SAMPLE_INVITATION, SAMPLE_WORKSPACE } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { invite: FakeMutation | null } = { invite: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({ useInvite: () => state.invite }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const LENA: Member = { ...OTHER_MEMBER }
let invite: FakeMutation

beforeEach(() => {
  invite = fakeMutation()
  state.invite = invite
  vi.mocked(toast.success).mockClear()
})

function renderForm(role: Role = 'owner') {
  const workspace: Workspace = { ...SAMPLE_WORKSPACE, role }
  render(<InviteForm workspace={workspace} members={[LENA]} />)
}

const email = () => screen.getByRole('textbox', { name: 'Invite by email' })
const send = () => userEvent.click(screen.getByRole('button', { name: 'Send invite' }))

describe('InviteForm', () => {
  it('has the address, the role (Member first) and the hint', () => {
    renderForm()
    expect(email()).toHaveAttribute('placeholder', 'teammate@company.com')
    expect(screen.getByRole('combobox', { name: 'Role' })).toHaveTextContent('Member')
    expect(
      screen.getByText('We email a link. They join by signing in with the Google account of that address. Invitations expire after 7 days.'),
    ).toBeInTheDocument()
  })

  it.each([
    ['owner', ['Member', 'Admin']],
    ['admin', ['Member']],
  ] as const)('offers a %s the roles they may give', async (role, offered) => {
    renderForm(role)
    await userEvent.click(screen.getByRole('combobox', { name: 'Role' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(offered)
  })

  it('sends the address with the role chosen, then clears the field and says so', async () => {
    renderForm()
    await userEvent.type(email(), 'Sam@Acme.dev')
    await userEvent.click(screen.getByRole('combobox', { name: 'Role' }))
    await userEvent.click(screen.getByRole('option', { name: 'Admin' }))
    await send()
    expect(invite.mutate.mock.calls[0]?.[0]).toEqual([{ email: 'Sam@Acme.dev', role: 'admin' }])
    succeed(invite, [SAMPLE_INVITATION])
    expect(email()).toHaveValue('')
    expect(toast.success).toHaveBeenCalledWith('Invitation sent to sam@acme.dev')
  })

  it('refuses a wrong address before sending', async () => {
    renderForm()
    await userEvent.type(email(), 'sam@acme')
    await send()
    expect(email()).toHaveAccessibleDescription('Enter a valid email address.')
    expect(invite.mutate).not.toHaveBeenCalled()
    await userEvent.type(email(), '.dev')
    expect(email()).not.toHaveAccessibleDescription()
  })

  it.each([
    ['Lena@Acme.dev', new ApiError({ status: 409, code: 'invitation.already_member' }), 'Lena Kowalski is already a member of Acme.'],
    ['sam@acme.dev', new ApiError({ status: 409, code: 'invitation.already_pending' }), 'sam@acme.dev already has a pending invitation. Resend it instead.'],
    ['sam@acme.dev', new ApiError({ status: 400, code: 'invitation.invalid_email' }), 'Enter a valid email address.'],
    ['sam@acme.dev', new ApiError({ status: 429, code: 'invitation.rate_limited' }), 'Too many invitations today. Try again tomorrow.'],
  ])('shows the refusal for %s at the field', async (address, error, message) => {
    renderForm()
    await userEvent.type(email(), address)
    await send()
    fail(invite, error)
    expect(email()).toHaveAccessibleDescription(message)
    expect(email()).toHaveValue(address)
  })
})
