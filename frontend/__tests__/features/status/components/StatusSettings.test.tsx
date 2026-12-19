import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StatusSettings } from '@/features/status/components/StatusSettings'
import type { Status, StatusCategory } from '@/features/status/schemas'
import type { Role } from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { fail, fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { SAMPLE_STATUSES, SAMPLE_WORKSPACE } from '../../../support/samples'

type FormProps = { status?: Status; startCategory: StatusCategory; onClose: () => void }

const state = vi.hoisted(() => {
  const holder: { move: FakeMutation | null; remove: FakeMutation | null; form: FormProps | null } = { move: null, remove: null, form: null }
  return holder
})

vi.mock('@/features/status/hooks', () => ({ useMoveStatus: () => state.move, useDeleteStatus: () => state.remove }))
vi.mock('@/features/status/components/StatusFormDialog', () => ({
  StatusFormDialog: (props: FormProps) => {
    state.form = props
    return <button onClick={props.onClose}>Close the form</button>
  },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const [TODO, PROGRESS, DONE] = SAMPLE_STATUSES
const REVIEW: Status = { id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b8a04', name: 'Code review', color: 'purple', category: 'in_progress', issueCount: 0 }
let move: FakeMutation
let remove: FakeMutation

beforeEach(() => {
  move = fakeMutation()
  remove = fakeMutation()
  state.move = move
  state.remove = remove
  state.form = null
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
})

function renderAs(role: Role) {
  render(<StatusSettings workspace={{ ...SAMPLE_WORKSPACE, role }} statuses={[{ ...TODO }, { ...PROGRESS }, REVIEW, { ...DONE }]} />)
}

const button = (name: string) => screen.getByRole('button', { name })

describe('StatusSettings', () => {
  it('shows the statuses in a card per category, in order', () => {
    renderAs('owner')
    const cards = screen.getAllByRole('region').map((card) => [
      within(card).getByRole('heading', { level: 2 }).textContent,
      within(card).getAllByRole('listitem').map((row) => row.textContent),
    ])
    expect(cards).toEqual([
      ['To do', ['To do0 issues']],
      ['In progress', ['In Progress0 issues', 'Code review0 issues']],
      ['Done', ['Done0 issues']],
    ])
  })

  it('shows a member the statuses without any button', () => {
    renderAs('member')
    expect(screen.getByText('Code review')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('moves a status inside its category, not past its edges', async () => {
    renderAs('admin')
    await userEvent.click(button('Move Code review up'))
    expect(move.mutate.mock.calls.map(([input]) => input)).toEqual([{ id: REVIEW.id, direction: 'up' }])
    for (const edge of ['Move Code review down', 'Move In Progress up', 'Move To do up', 'Move To do down']) {
      expect(button(edge)).toHaveAttribute('aria-disabled', 'true')
      await userEvent.click(button(edge))
    }
    expect(move.mutate).toHaveBeenCalledOnce()
    fail(move, new ApiError({ status: 500 }))
    expect(toast.error).toHaveBeenCalledWith('Could not move this status. Try again.')
  })

  it('opens the form for a category and for a status', async () => {
    renderAs('owner')
    await userEvent.click(button('Add status to Done'))
    expect(state.form).toMatchObject({ status: undefined, startCategory: 'done' })
    await userEvent.click(button('Close the form'))
    await userEvent.click(button('Edit Code review'))
    expect(state.form).toMatchObject({ status: REVIEW, startCategory: 'in_progress' })
  })

  it('asks before deleting, then deletes and says so', async () => {
    renderAs('owner')
    await userEvent.click(button('Delete Code review'))
    const dialog = screen.getByRole('dialog', { name: 'Delete status "Code review"?' })
    expect(remove.mutate).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete status' }))
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument()
    expect(remove.mutate.mock.calls[0]?.[0]).toEqual({ id: REVIEW.id, moveIssuesTo: undefined })
    succeed(remove, undefined)
    expect(toast.success).toHaveBeenCalledWith('Code review was deleted.')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks where the issues of a status go, and sends nothing before that is chosen', async () => {
    render(<StatusSettings workspace={{ ...SAMPLE_WORKSPACE, role: 'admin' }} statuses={[{ ...TODO }, { ...PROGRESS }, { ...REVIEW, issueCount: 4 }, { ...DONE }]} />)
    await userEvent.click(button('Delete Code review'))
    const dialog = screen.getByRole('dialog', { name: 'Delete status "Code review"?' })
    const confirm = within(dialog).getByRole('button', { name: 'Delete status' })
    expect(confirm).toBeDisabled()
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Move its 4 issues to' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['To do', 'In Progress', 'Done'])
    await userEvent.click(screen.getByRole('option', { name: 'In Progress' }))
    expect(remove.mutate).not.toHaveBeenCalled()
    await userEvent.click(confirm)
    expect(remove.mutate.mock.calls[0]?.[0]).toEqual({ id: REVIEW.id, moveIssuesTo: PROGRESS.id })
    fail(remove, new ApiError({ status: 409, code: 'status.in_use', detail: 'The status still has issues.' }))
    expect(toast.error).toHaveBeenCalledWith('The status still has issues.')
    expect(dialog).toBeInTheDocument()
  })

  it('cannot delete the last status of a category', () => {
    renderAs('owner')
    expect(button('Delete To do')).toBeDisabled()
    expect(button('Delete Done')).toBeDisabled()
    expect(button('Delete In Progress')).toBeEnabled()
  })
})
