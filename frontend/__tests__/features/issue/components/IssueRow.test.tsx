import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IssueRow } from '@/features/issue/components/IssueRow'
import type { Issue } from '@/features/issue/schemas'
import { SAMPLE_CHOICES, SAMPLE_ISSUE, SAMPLE_ME, SAMPLE_STATUSES } from '../../../support/samples'

const state = vi.hoisted(() => ({ change: vi.fn(), pending: false, asked: [''] }))

vi.mock('@/features/issue/hooks', () => ({
  useEditIssue: (workspaceId: string, key: string) => {
    state.asked = [workspaceId, key]
    return { change: state.change, pending: state.pending }
  },
}))
vi.mock('@/features/status', () => ({ StatusLozenge: ({ status }: { status: { name: string } }) => <span>{status.name}</span> }))

beforeEach(() => {
  state.change = vi.fn().mockResolvedValue(true)
  state.pending = false
})

function renderRow(issue: Issue = { ...SAMPLE_ISSUE }, showProject = true) {
  render(
    <MemoryRouter>
      <table>
        <tbody>
          <IssueRow workspaceId="ws" base="/w/acme" issue={issue} choices={SAMPLE_CHOICES} showProject={showProject} />
        </tbody>
      </table>
    </MemoryRouter>,
  )
}

describe('IssueRow', () => {
  it('shows the issue, with links to its page', () => {
    renderRow()
    expect(screen.getByRole('link', { name: 'WEB-12' })).toHaveAttribute('href', '/w/acme/issues/WEB-12')
    expect(screen.getByRole('link', { name: 'Add dark mode' })).toHaveAttribute('href', '/w/acme/issues/WEB-12')
    expect(screen.getByRole('cell', { name: 'Website' })).toBeInTheDocument()
    expect(state.asked).toEqual(['ws', 'WEB-12'])
  })

  it('leaves the project out on the page of a project', () => {
    renderRow({ ...SAMPLE_ISSUE }, false)
    expect(screen.queryByText('Website')).not.toBeInTheDocument()
  })

  it('changes title, status, priority and assignee in place', async () => {
    renderRow()
    await userEvent.click(screen.getByRole('button', { name: 'Status of WEB-12: To do' }))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Done' }))
    await userEvent.click(screen.getByRole('button', { name: 'Priority of WEB-12: High' }))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Low' }))
    await userEvent.click(screen.getByRole('button', { name: 'Assignee of WEB-12: Lena Kowalski' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Assign to me' }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit the title of WEB-12' }))
    await userEvent.type(screen.getByRole('textbox'), ' now{Enter}')
    expect(state.change.mock.calls).toEqual([
      [{ statusId: SAMPLE_STATUSES[2].id }],
      [{ priority: 'low' }],
      [{ assigneeId: SAMPLE_ME.id }],
      [{ title: 'Add dark mode now' }],
    ])
  })

  it('keeps the old value when a change is refused', async () => {
    state.change.mockResolvedValue(false)
    renderRow()
    await userEvent.click(screen.getByRole('button', { name: 'Status of WEB-12: To do' }))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Done' }))
    expect(screen.getByRole('button', { name: 'Status of WEB-12: To do' })).toBeInTheDocument()
  })

  it('marks its fields while a change is saved', () => {
    state.pending = true
    renderRow()
    expect(screen.getByRole('button', { name: /^Status/ })).toHaveAttribute('aria-busy', 'true')
  })

  it('cannot be changed in an archived project', () => {
    renderRow({ ...SAMPLE_ISSUE, project: { key: 'WEB', name: 'Website', archived: true } })
    expect(within(screen.getByRole('row')).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('To do')).toBeInTheDocument()
    expect(screen.getByText('Lena Kowalski')).toBeInTheDocument()
  })
})
