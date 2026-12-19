import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StatusFormDialog } from '@/features/status/components/StatusFormDialog'
import type { Status, StatusColor } from '@/features/status/schemas'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_STATUSES } from '../../../support/samples'

const state = vi.hoisted(() => {
  const holder: { create: FakeMutation | null; edit: FakeMutation | null; editedId: string } = { create: null, edit: null, editedId: '' }
  return holder
})

vi.mock('@/features/status/hooks', () => ({
  useCreateStatus: () => state.create,
  useEditStatus: (_ws: string, id: string) => {
    state.editedId = id
    return state.edit
  },
}))
vi.mock('@/features/status/components/ColorPicker', () => ({
  ColorPicker: ({ value, onChange }: { value: StatusColor; onChange: (color: StatusColor) => void }) => (
    <button type="button" onClick={() => onChange('purple')}>
      Colour {value}
    </button>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const PROGRESS: Status = { ...SAMPLE_STATUSES[1] }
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

function open(status?: Status) {
  render(<StatusFormDialog workspaceId="ws" status={status} startCategory="in_progress" onClose={onClose} />)
}

const name = () => screen.getByRole('textbox', { name: 'Name' })
const category = () => screen.getByRole('combobox', { name: 'Category' })

describe('StatusFormDialog', () => {
  it('adds a status in the category it was opened for, grey until chosen', async () => {
    open()
    expect(category()).toHaveTextContent('In progress')
    await userEvent.type(name(), ' Code review ')
    await userEvent.click(screen.getByRole('button', { name: 'Colour grey' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add status' }))
    expect(create.mutate.mock.calls[0]?.[0]).toEqual({ name: 'Code review', color: 'purple', category: 'in_progress' })
    succeed(create, PROGRESS)
    expect(toast.success).toHaveBeenCalledWith('Code review was added.')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('needs a name', async () => {
    open()
    await userEvent.click(screen.getByRole('button', { name: 'Add status' }))
    expect(name()).toHaveAccessibleDescription('Name is required.')
    expect(create.mutate).not.toHaveBeenCalled()
  })

  it('edits name, colour and category', async () => {
    open(PROGRESS)
    expect(screen.getByRole('dialog', { name: 'Edit status' })).toBeInTheDocument()
    expect(name()).toHaveValue('In Progress')
    await userEvent.click(category())
    await userEvent.click(screen.getByRole('option', { name: 'Done' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(state.editedId).toBe(PROGRESS.id)
    expect(edit.mutate.mock.calls[0]?.[0]).toEqual({ name: 'In Progress', color: 'blue', category: 'done' })
    succeed(edit, PROGRESS)
    expect(toast.success).toHaveBeenCalledWith('Status saved.')
  })

  it('shows a taken name at the name, until it is changed', async () => {
    create.error = new ApiError({ status: 409, code: 'status.name_taken', detail: 'There is already a status named Done.' })
    open()
    expect(name()).toHaveAccessibleDescription('There is already a status named Done.')
    await userEvent.type(name(), 'x')
    expect(create.reset).toHaveBeenCalled()
  })

  it('shows the last status of a category at the category', () => {
    edit.error = new ApiError({ status: 409, code: 'status.last_in_category', detail: 'Last one.' })
    open(PROGRESS)
    expect(category()).toHaveAccessibleDescription('Last one.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows any other reason of the server', () => {
    create.error = new ApiError({ status: 409, code: 'status.limit_reached', detail: 'At most 20 statuses.' })
    open()
    expect(screen.getByRole('alert')).toHaveTextContent('At most 20 statuses.')
  })
})
