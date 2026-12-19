import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InviteRows } from '@/features/workspace/components/InviteRows'
import type { Workspace } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_INVITATION, SAMPLE_WORKSPACE } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { invite: FakeMutation | null; workspaceId: string | null } = { invite: null, workspaceId: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({
  useInvite: (workspaceId: string) => {
    state.workspaceId = workspaceId
    return state.invite
  },
}))

const ACME: Workspace = { ...SAMPLE_WORKSPACE }
let invite: FakeMutation

beforeEach(() => {
  invite = fakeMutation()
  state.invite = invite
})

const email = (n: number) => screen.getByRole('textbox', { name: `Email ${n}` })
const send = () => screen.getByRole('button', { name: /^Send/ })

describe('InviteRows', () => {
  it('starts with two empty rows and nothing to send', () => {
    render(<InviteRows workspace={ACME} onDone={vi.fn()} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(email(1)).toHaveAttribute('placeholder', 'teammate@company.com')
    expect(screen.getByRole('combobox', { name: 'Role 1' })).toHaveTextContent('Member')
    expect(send()).toHaveTextContent('Send invitation')
    expect(send()).toBeDisabled()
    expect(state.workspaceId).toBe(ACME.id)
  })

  it('counts the filled rows and sends them together', async () => {
    const onDone = vi.fn()
    render(<InviteRows workspace={ACME} onDone={onDone} />)
    await userEvent.type(email(1), ' lena@acme.dev ')
    expect(send()).toHaveTextContent('Send invitation')
    await userEvent.type(email(2), 'kim@acme.dev')
    expect(send()).toHaveTextContent('Send 2 invitations')
    await userEvent.click(send())
    expect(invite.mutate.mock.calls[0]?.[0]).toEqual([
      { email: 'lena@acme.dev', role: 'member' },
      { email: 'kim@acme.dev', role: 'member' },
    ])
    succeed(invite, [SAMPLE_INVITATION, SAMPLE_INVITATION])
    expect(onDone).toHaveBeenCalledWith(2)
  })

  it('marks a wrong address and sends nothing', async () => {
    render(<InviteRows workspace={ACME} onDone={vi.fn()} />)
    await userEvent.type(email(1), 'lena@acme')
    await userEvent.click(send())
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(email(1)).toHaveAttribute('aria-invalid', 'true')
    expect(invite.mutate).not.toHaveBeenCalled()
  })

  it('adds and removes rows, always keeping one', async () => {
    render(<InviteRows workspace={ACME} onDone={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Add another' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    await userEvent.type(email(2), 'kim@acme.dev')
    await userEvent.click(screen.getAllByRole('button', { name: 'Remove this person' })[0] ?? document.body)
    expect(email(1)).toHaveValue('kim@acme.dev')
    for (const button of screen.getAllByRole('button', { name: 'Remove this person' })) await userEvent.click(button)
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(email(1)).toHaveValue('')
  })

  it('can be skipped', async () => {
    const onDone = vi.fn()
    render(<InviteRows workspace={ACME} onDone={onDone} />)
    await userEvent.click(screen.getByRole('button', { name: 'Skip for now' }))
    expect(onDone).toHaveBeenCalledWith(0)
  })

  it('explains the invitation and shows a refusal', () => {
    invite.error = new ApiError({ status: 429, code: 'invitation.rate_limited' })
    render(<InviteRows workspace={ACME} onDone={vi.fn()} />)
    expect(
      screen.getByText(
        'We email each person a link. They join by signing in with the Google account of that address. Invitations expire after 7 days.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Too many invitations today. Try again tomorrow.')
  })
})
