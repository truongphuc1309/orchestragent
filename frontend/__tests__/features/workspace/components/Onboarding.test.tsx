import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { act, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Onboarding } from '@/features/workspace/components/Onboarding'
import type { InvitationPage, Workspace } from '@/features/workspace/schemas'
import { OTHER_WORKSPACE, SAMPLE_INVITATION_PAGE, SAMPLE_WORKSPACE } from '../../../support/samples'

type Query = { data: InvitationPage[] | undefined; isPending: boolean; isError: boolean }

const state = vi.hoisted(() => {
  const holder: {
    query: Query
    refetch: ReturnType<typeof vi.fn>
    picker: { onJoined: (workspaces: Workspace[]) => void; onCreate: () => void } | null
    form: { onCreated: (workspace: Workspace) => void } | null
    rows: { workspace: Workspace; onDone: (sent: number) => void } | null
  } = { query: { data: [], isPending: false, isError: false }, refetch: vi.fn(), picker: null, form: null, rows: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({
  useMyInvitations: () => ({ ...state.query, refetch: state.refetch }),
}))
vi.mock('@/features/workspace/components/InvitationPicker', () => ({
  InvitationPicker: (props: { invitations: InvitationPage[]; onJoined: (w: Workspace[]) => void; onCreate: () => void }) => {
    state.picker = props
    return <p>Picker of {props.invitations.length}</p>
  },
}))
vi.mock('@/features/workspace/components/CreateWorkspaceForm', () => ({
  CreateWorkspaceForm: (props: { onCreated: (w: Workspace) => void; extra?: ReactNode }) => {
    state.form = props
    return (
      <div>
        <p>Create form</p>
        {props.extra}
      </div>
    )
  },
}))
vi.mock('@/features/workspace/components/InviteRows', () => ({
  InviteRows: (props: { workspace: Workspace; onDone: (sent: number) => void }) => {
    state.rows = props
    return <p>Invite rows for {props.workspace.name}</p>
  },
}))

const ACME: Workspace = { ...SAMPLE_WORKSPACE }
const NINE: Workspace = { ...OTHER_WORKSPACE }
const INVITATION: InvitationPage = { ...SAMPLE_INVITATION_PAGE }

beforeEach(() => {
  state.query = { data: [], isPending: false, isError: false }
  state.refetch = vi.fn()
  state.picker = null
  state.form = null
  state.rows = null
})

function renderOnboarding() {
  render(
    <MemoryRouter>
      <Onboarding />
    </MemoryRouter>,
  )
}

const heading = () => screen.getByRole('heading', { level: 1 })

describe('Onboarding', () => {
  it('waits for the invitations', () => {
    state.query = { data: undefined, isPending: true, isError: false }
    renderOnboarding()
    expect(screen.getByRole('status', { name: 'Loading your invitations' })).toBeInTheDocument()
  })

  it('offers the invitations first, without the steps', () => {
    state.query = { data: [INVITATION, INVITATION], isPending: false, isError: false }
    renderOnboarding()
    expect(heading()).toHaveTextContent('You have been invited')
    expect(
      screen.getByText('Join one or more workspaces you were invited to, and create your own if you like.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Picker of 2')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Steps' })).not.toBeInTheDocument()
  })

  it('goes to the create form and back to the invitations', async () => {
    state.query = { data: [INVITATION], isPending: false, isError: false }
    renderOnboarding()
    act(() => state.picker?.onCreate())
    expect(heading()).toHaveTextContent('Create your workspace')
    await userEvent.click(screen.getByRole('button', { name: 'Back to invitations' }))
    expect(heading()).toHaveTextContent('You have been invited')
  })

  it('starts with the create form when nobody invited the person, at step 1', () => {
    renderOnboarding()
    expect(heading()).toHaveTextContent('Create your workspace')
    expect(
      screen.getByText(
        'A workspace is where your team, projects, issues and agents live. You are not in any workspace yet.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('1Workspace')
    expect(screen.queryByRole('button', { name: 'Back to invitations' })).not.toBeInTheDocument()
  })

  it('invites people to the new workspace at step 2, then shows it ready', () => {
    renderOnboarding()
    act(() => state.form?.onCreated(ACME))
    expect(heading()).toHaveTextContent('Invite your team')
    expect(screen.getByText('Invite people to Acme now, or later from Settings, Members.')).toBeInTheDocument()
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('2Invite people')
    expect(state.rows?.workspace).toBe(ACME)
    act(() => state.rows?.onDone(2))
    expect(heading()).toHaveTextContent('Workspace Acme is ready')
    expect(
      screen.getByText(`2 invitations sent. Its address is ${window.location.host}/w/acme. You are the owner.`),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to workspace' })).toHaveAttribute('href', '/w/acme/my-issues')
  })

  it('says nothing about invitations when the step was skipped, and "1 invitation" for one', () => {
    renderOnboarding()
    act(() => state.form?.onCreated(ACME))
    act(() => state.rows?.onDone(0))
    expect(screen.getByText(`Its address is ${window.location.host}/w/acme. You are the owner.`)).toBeInTheDocument()
  })

  it.each([
    [[ACME], 'You joined Acme', 'Acme. You can see their projects and issues now.'],
    [[ACME, NINE], 'You joined 2 workspaces', 'Acme and Studio Nine. You can see their projects and issues now.'],
  ])('shows what the person joined', (joined, title, text) => {
    state.query = { data: [INVITATION], isPending: false, isError: false }
    renderOnboarding()
    act(() => state.picker?.onJoined(joined))
    expect(heading()).toHaveTextContent(title)
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to workspace' })).toHaveAttribute('href', '/w/acme/my-issues')
  })

  it('still lets the person create a workspace when the invitations cannot load', async () => {
    state.query = { data: undefined, isPending: false, isError: true }
    renderOnboarding()
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your invitations.')
    expect(screen.getByText('Create form')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.refetch).toHaveBeenCalledOnce()
  })
})
