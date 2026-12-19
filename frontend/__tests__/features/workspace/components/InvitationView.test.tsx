import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InvitationView } from '@/features/workspace/components/InvitationView'
import type { InvitationPage } from '@/features/workspace/schemas'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_INVITATION_PAGE, SAMPLE_WORKSPACE } from '../../../support/samples'

type Query = { data: InvitationPage | undefined; isPending: boolean; isError: boolean; error: Error | null }

const state = vi.hoisted(() => {
  const holder: {
    query: Query
    refetch: ReturnType<typeof vi.fn>
    accept: FakeMutation | null
    signOut: FakeMutation | null
    asked: string | null
  } = { query: { data: undefined, isPending: true, isError: false, error: null }, refetch: vi.fn(), accept: null, signOut: null, asked: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({
  useInvitation: (id: string) => {
    state.asked = id
    return { ...state.query, refetch: state.refetch }
  },
  useAcceptInvitation: () => state.accept,
}))
vi.mock('@/features/auth', () => ({ useSignOut: () => state.signOut }))
vi.mock('@/features/workspace/components/WorkspaceAvatar', () => ({
  WorkspaceAvatar: ({ name }: { name: string }) => <span>avatar {name}</span>,
}))

let accept: FakeMutation
let signOut: FakeMutation

beforeEach(() => {
  accept = fakeMutation()
  signOut = fakeMutation()
  state.accept = accept
  state.signOut = signOut
  state.refetch = vi.fn()
})

function show(page: Partial<InvitationPage> | null, extra: Partial<Query> = {}) {
  state.query = {
    data: page === null ? undefined : { ...SAMPLE_INVITATION_PAGE, ...page },
    isPending: false,
    isError: false,
    error: null,
    ...extra,
  }
  render(
    <MemoryRouter initialEntries={['/invitations/i1']}>
      <Routes>
        <Route path="/invitations/:id" element={<InvitationView invitationId="i1" />} />
        <Route path="/w/acme/my-issues" element={<p>Acme issues</p>} />
        <Route path="/" element={<p>Start</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

const heading = () => screen.getByRole('heading', { level: 1 })

describe('InvitationView', () => {
  it('asks for the invitation of the link and waits', () => {
    show(null, { isPending: true })
    expect(state.asked).toBe('i1')
    expect(screen.getByRole('status', { name: 'Loading the invitation' })).toBeInTheDocument()
  })

  it('invites to join, with who invited, the role and the members', () => {
    show({})
    expect(heading()).toHaveTextContent('Join Acme')
    expect(screen.getByText('avatar Acme')).toBeInTheDocument()
    expect(screen.getByText('Ana Silva invited you to join as Member')).toBeInTheDocument()
    expect(screen.getByText('12 members')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Not now' })).toHaveAttribute('href', '/')
  })

  it('joins and opens the workspace', async () => {
    show({})
    await userEvent.click(screen.getByRole('button', { name: 'Join Acme' }))
    expect(accept.mutate.mock.calls[0]?.[0]).toBe(SAMPLE_INVITATION_PAGE.id)
    succeed(accept, SAMPLE_WORKSPACE)
    expect(await screen.findByText('Acme issues')).toBeInTheDocument()
  })

  it('shows why joining failed', () => {
    accept.error = new ApiError({ status: 409, code: 'invitation.revoked', detail: 'This invitation was revoked.' })
    show({})
    expect(screen.getByRole('alert')).toHaveTextContent('This invitation was revoked.')
  })

  it('opens the workspace at once for a member', () => {
    show({ state: 'joined' })
    expect(screen.getByText('Acme issues')).toBeInTheDocument()
  })

  it.each([
    ['expired', 'This invitation has expired', 'Invitations to Acme are valid for 7 days. Ask Ana Silva to send you a new one.'],
    ['revoked', 'This invitation was revoked', 'Ask Ana Silva if you still need access.'],
    ['used', 'This invitation was already used', 'Ask Ana Silva if you still need access.'],
  ] as const)('explains a %s invitation and leads home', (status, title, text) => {
    show({ state: status })
    expect(heading()).toHaveTextContent(title)
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Orchestragent' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('button', { name: /Join/ })).not.toBeInTheDocument()
  })

  it('shows both addresses for another account and offers to sign out', async () => {
    show({ state: 'other_account', invitedEmail: 'an@company.com', yourEmail: 'an.personal@gmail.com' })
    expect(heading()).toHaveTextContent('This invitation is for another account')
    expect(heading().nextElementSibling).toHaveTextContent(
      'This invitation is for an@company.com. You are signed in as an.personal@gmail.com. Sign out, then sign in with the Google account of an@company.com to join Acme.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut.mutate).toHaveBeenCalledOnce()
    expect(screen.getByRole('link', { name: 'Go to Orchestragent' })).toBeInTheDocument()
  })

  it('says a link that leads nowhere', () => {
    show(null, { isError: true, error: new ApiError({ status: 404, code: 'invitation.not_found' }) })
    expect(heading()).toHaveTextContent('Invitation not found')
  })

  it('offers to try again after other failures', async () => {
    show(null, { isError: true, error: new ApiError({ status: 503 }) })
    expect(screen.getByRole('alert')).toHaveTextContent('Orchestragent is temporarily unavailable. Try again in a moment.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
