import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectFormDialog } from '@/features/project/components/ProjectFormDialog'
import type { Project } from '@/features/project/schemas'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_PROJECT } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { create: FakeMutation | null; edit: FakeMutation | null; editedKey: string } = { create: null, edit: null, editedKey: '' }
  return holder
})

vi.mock('@/features/project/hooks', () => ({
  useCreateProject: () => state.create,
  useEditProject: (_ws: string, key: string) => {
    state.editedKey = key
    return state.edit
  },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

let create: FakeMutation
let edit: FakeMutation
const onClose = vi.fn()

beforeEach(() => {
  create = fakeMutation()
  edit = fakeMutation()
  state.create = create
  state.edit = edit
  onClose.mockClear()
  vi.mocked(toast.success).mockClear()
})

function open(project?: Project) {
  return render(<ProjectFormDialog open workspaceId="ws" project={project} onClose={onClose} />)
}

const field = (name: string) => screen.getByRole('textbox', { name })
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create project' }))

describe('ProjectFormDialog, new project', () => {
  it('suggests a key from the name until the key is edited', async () => {
    open()
    await userEvent.type(field('Name'), 'Mobile App')
    expect(field('Key')).toHaveValue('MOB')
    await userEvent.clear(field('Key'))
    await userEvent.type(field('Key'), 'ap-p1')
    expect(field('Key')).toHaveValue('APP')
    await userEvent.type(field('Name'), ' Two')
    expect(field('Key')).toHaveValue('APP')
  })

  it('creates it, says so and closes', async () => {
    open()
    await userEvent.type(field('Name'), ' Website ')
    await userEvent.type(field('Description'), 'The public site.')
    await submit()
    expect(create.mutate.mock.calls[0]?.[0]).toEqual({ name: 'Website', key: 'WEB', description: 'The public site.' })
    expect(onClose).not.toHaveBeenCalled()
    succeed(create, SAMPLE_PROJECT)
    expect(toast.success).toHaveBeenCalledWith('Website was created.')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('says what is missing and sends nothing', async () => {
    open()
    expect(screen.getByText('Key cannot be changed later. 2 to 10 capital letters.')).toBeInTheDocument()
    expect(screen.queryByText('Name is required.')).not.toBeInTheDocument()
    await submit()
    expect(field('Name')).toHaveAccessibleDescription('Name is required.')
    expect(field('Key')).toHaveAccessibleDescription(/^Key must be 2 to 10 capital letters\./)
    expect(field('Key')).toBeInvalid()
    expect(create.mutate).not.toHaveBeenCalled()
  })

  it('shows a taken key at the key, until it is changed', async () => {
    create.error = new ApiError({ status: 409, code: 'project.key_taken', detail: 'Taken.' })
    open()
    expect(field('Key')).toHaveAccessibleDescription(/^This key is already taken\./)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.type(field('Key'), 'X')
    expect(create.reset).toHaveBeenCalled()
  })

  it('shows a refused name at the name', () => {
    create.error = new ApiError({ status: 400, code: 'project.invalid_name', detail: 'No control characters.' })
    open()
    expect(field('Name')).toHaveAccessibleDescription('No control characters.')
  })

  it('shows any other failure and keeps what was typed', async () => {
    const { rerender } = open()
    await userEvent.type(field('Name'), 'Website')
    state.create = { ...create, error: new ApiError({ status: 500 }) }
    rerender(<ProjectFormDialog open workspaceId="ws" onClose={onClose} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save the project. Try again.')
    expect(field('Name')).toHaveValue('Website')
  })

  it('closes on Cancel', async () => {
    open()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('ProjectFormDialog, edit', () => {
  it('gives the keyboard focus back to where it is told', async () => {
    const dialog = (shown: boolean) => (
      <>
        <button>Menu</button>
        <ProjectFormDialog
          open={shown}
          workspaceId="ws"
          project={SAMPLE_PROJECT}
          onClose={onClose}
          returnFocusTo={() => screen.getByText('Menu')}
        />
      </>
    )
    const { rerender } = render(dialog(true))
    rerender(dialog(false))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus())
  })

  it('starts with the values, the key fixed, and saves name and description', async () => {
    open(SAMPLE_PROJECT)
    expect(screen.getByRole('dialog', { name: 'Edit project' })).toBeInTheDocument()
    expect(field('Key')).toHaveValue('WEB')
    expect(field('Key')).toBeDisabled()
    await userEvent.clear(field('Name'))
    await userEvent.type(field('Name'), 'Site')
    await userEvent.clear(field('Description'))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(state.editedKey).toBe('WEB')
    expect(edit.mutate.mock.calls[0]?.[0]).toEqual({ name: 'Site', description: '' })
    expect(create.mutate).not.toHaveBeenCalled()
    succeed(edit, SAMPLE_PROJECT)
    expect(toast.success).toHaveBeenCalledWith('Project saved.')
    expect(onClose).toHaveBeenCalledOnce()
  })
})
