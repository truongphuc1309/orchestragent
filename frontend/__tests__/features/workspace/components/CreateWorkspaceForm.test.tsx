import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateWorkspaceForm } from '@/features/workspace/components/CreateWorkspaceForm'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_WORKSPACE } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { create: FakeMutation | null } = { create: null }
  return holder
})

vi.mock('@/features/workspace/hooks', () => ({ useCreateWorkspace: () => state.create }))

let create: FakeMutation

beforeEach(() => {
  create = fakeMutation()
  state.create = create
})

const name = () => screen.getByRole('textbox', { name: 'Workspace name' })
const key = () => screen.getByRole('textbox', { name: 'Workspace key' })
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create workspace' }))

describe('CreateWorkspaceForm', () => {
  it('suggests the key from the name and shows the address it makes', async () => {
    render(<CreateWorkspaceForm onCreated={vi.fn()} />)
    expect(name()).toHaveAttribute('placeholder', 'Acme')
    expect(key()).toHaveAttribute('placeholder', 'ACME')
    await userEvent.type(name(), 'Studio Nine')
    expect(key()).toHaveValue('SN')
    expect(key()).toHaveAccessibleDescription(
      `Short name in the workspace address: ${window.location.host}/w/sn. 2 to 10 letters; it cannot be changed later. Issue IDs come from each project’s own key.`,
    )
  })

  it('keeps a key the person typed, in capitals and letters only', async () => {
    render(<CreateWorkspaceForm onCreated={vi.fn()} />)
    await userEvent.type(key(), 'ac-me1')
    expect(key()).toHaveValue('ACME')
    await userEvent.type(name(), 'Studio Nine')
    expect(key()).toHaveValue('ACME')
  })

  it('names what is wrong and sends nothing', async () => {
    render(<CreateWorkspaceForm onCreated={vi.fn()} />)
    await submit()
    expect(name()).toHaveAccessibleDescription('Workspace name is required.')
    expect(screen.getByText('Key must be 2 to 10 capital letters.')).toBeInTheDocument()
    expect(name()).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(name(), 'A')
    await submit()
    expect(screen.getByText('Key must be 2 to 10 capital letters.')).toBeInTheDocument()
    expect(create.mutate).not.toHaveBeenCalled()
  })

  it('creates the workspace with the trimmed name and hands it on', async () => {
    const onCreated = vi.fn()
    render(<CreateWorkspaceForm onCreated={onCreated} />)
    await userEvent.type(name(), '  Acme  ')
    await submit()
    expect(create.mutate.mock.calls[0]?.[0]).toEqual({ name: 'Acme', key: 'ACME' })
    succeed(create, SAMPLE_WORKSPACE)
    expect(onCreated).toHaveBeenCalledWith(SAMPLE_WORKSPACE)
  })

  it('says a taken key at the key, and forgets it when the key changes', async () => {
    create.error = new ApiError({ status: 409, code: 'workspace.key_taken' })
    render(<CreateWorkspaceForm onCreated={vi.fn()} />)
    expect(screen.getByText('This key is already taken.')).toBeInTheDocument()
    expect(key()).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(key(), 'X')
    expect(create.reset).toHaveBeenCalled()
  })

  it.each([
    [new ApiError({ status: 400, code: 'workspace.name_invalid', detail: 'Name has a control character.' }), 'Name has a control character.'],
    [new ApiError({ status: 503 }), 'Orchestragent is temporarily unavailable. Try again in a moment.'],
    [new ApiError({ status: 500 }), 'Could not create the workspace. Try again.'],
  ])('shows other refusals and failures', (error, message) => {
    create.error = error
    render(<CreateWorkspaceForm onCreated={vi.fn()} />)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
  })

  it('shows the extra buttons and a busy submit button while it creates', () => {
    create.isPending = true
    render(<CreateWorkspaceForm onCreated={vi.fn()} extra={<button type="button">Back</button>} />)
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Create workspace/ })).toBeDisabled()
  })
})
