import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IssueDetail } from '@/features/issue/components/IssueDetail'
import type { Issue } from '@/features/issue/schemas'
import type { Role } from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { fail, fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import {
  OTHER_MEMBER,
  SAMPLE_CHOICES,
  SAMPLE_ISSUE,
  SAMPLE_ISSUE_EVENT,
  SAMPLE_STATUSES,
  SAMPLE_WORKSPACE,
} from '../../../support/samples'
import { Where } from '../../../support/where'

const state = vi.hoisted(() => {
  const holder: { change: ReturnType<typeof vi.fn>; remove: FakeMutation | null } = { change: vi.fn(), remove: null }
  return holder
})

vi.mock('@/features/issue/hooks', () => ({
  useEditIssue: () => ({ change: state.change, pending: false }),
  useDeleteIssue: () => state.remove,
}))
vi.mock('@/features/project', () => ({ projectPath: (base: string, key: string) => `${base}/projects/${key.toLowerCase()}` }))
vi.mock('@/features/workspace', () => ({ workspacePath: (key: string) => `/w/${key.toLowerCase()}` }))
vi.mock('@/features/status', () => ({ StatusLozenge: ({ status }: { status: { name: string } }) => <span>{status.name}</span> }))
vi.mock('@/features/issue/components/EditableTitle', () => ({
  EditableTitle: ({ onSave, readOnly, children }: { onSave: (title: string) => void; readOnly: boolean; children: ReactNode }) => (
    <div>
      {children}
      {!readOnly && <button onClick={() => onSave('New title')}>Save title</button>}
    </div>
  ),
}))
vi.mock('@/features/issue/components/IssueDescription', () => ({
  IssueDescription: ({ description, onSave, readOnly }: { description: string; onSave: (text: string) => void; readOnly: boolean }) => (
    <div>
      <p>{description}</p>
      {!readOnly && <button onClick={() => onSave('New text')}>Save text</button>}
    </div>
  ),
}))
vi.mock('@/features/issue/components/IssueActivity', () => ({
  IssueActivity: ({ events }: { events: unknown[] }) => <p>Activity of {events.length}</p>,
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }))

let remove: FakeMutation

beforeEach(() => {
  remove = fakeMutation()
  state.remove = remove
  state.change = vi.fn().mockResolvedValue(true)
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
})

function renderDetail({ issue = { ...SAMPLE_ISSUE }, role = 'owner', meId = SAMPLE_CHOICES.meId }: { issue?: Issue; role?: Role; meId?: string } = {}) {
  render(
    <MemoryRouter initialEntries={['/w/acme/issues/WEB-12']}>
      <IssueDetail
        workspace={{ ...SAMPLE_WORKSPACE, role }}
        details={{ issue, description: 'For everyone', events: [SAMPLE_ISSUE_EVENT] }}
        choices={{ ...SAMPLE_CHOICES, meId }}
      />
      <Where />
    </MemoryRouter>,
  )
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
async function askDelete() {
  await userEvent.click(button('Issue actions'))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Delete WEB-12' }))
  return within(screen.getByRole('dialog', { name: 'Delete WEB-12?' }))
}

describe('IssueDetail', () => {
  it('shows title, description, activity and properties', () => {
    renderDetail()
    expect(screen.getByRole('heading', { level: 1, name: 'Add dark mode' })).toBeInTheDocument()
    expect(screen.getByText('For everyone')).toBeInTheDocument()
    expect(screen.getByText('Activity of 1')).toBeInTheDocument()
    const panel = within(screen.getByRole('complementary', { name: 'Properties' }))
    expect(panel.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Status',
      'Assignee',
      'Priority',
      'Project',
      'Creator',
      'Created',
      'Updated',
    ])
    expect(panel.getByRole('link', { name: /Website/ })).toHaveAttribute('href', '/w/acme/projects/web')
    expect(panel.getByText('Ana Silva')).toBeInTheDocument()
  })

  it('changes each value on its own', async () => {
    renderDetail()
    await userEvent.click(button('Save title'))
    await userEvent.click(button('Save text'))
    await userEvent.click(button('Status: To do'))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Done' }))
    await userEvent.click(button('Assignee: Lena Kowalski'))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Unassigned' }))
    await userEvent.click(button('Priority: High'))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'None' }))
    expect(state.change.mock.calls).toEqual([
      [{ title: 'New title' }],
      [{ description: 'New text' }],
      [{ statusId: SAMPLE_STATUSES[2].id }],
      [{ assigneeId: null }],
      [{ priority: 'none' }],
    ])
  })

  it('copies the full address, or says that it could not', async () => {
    const user = userEvent.setup()
    renderDetail()
    await user.click(button('Copy link'))
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/w/acme/issues/WEB-12`)
    expect(toast.success).toHaveBeenCalledWith('Link copied.')
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('refused'))
    await user.click(button('Copy link'))
    expect(toast.error).toHaveBeenCalledWith('Could not copy the link. Copy it from the address bar.')
  })

  it('deletes after a question and leaves for All issues', async () => {
    renderDetail()
    const dialog = await askDelete()
    expect(dialog.getByText(/"Add dark mode" and its activity are removed for everyone\./)).toBeInTheDocument()
    expect(remove.mutate).not.toHaveBeenCalled()
    await userEvent.click(dialog.getByRole('button', { name: 'Delete issue' }))
    expect(remove.mutate.mock.calls[0]?.[0]).toBe('WEB-12')
    expect(screen.getByTestId('where')).toHaveTextContent('/w/acme/issues/WEB-12')
    succeed(remove, undefined)
    expect(toast.success).toHaveBeenCalledWith('WEB-12 was deleted.')
    expect(screen.getByTestId('where').textContent).toBe('/w/acme/issues')
  })

  it('stays when deleting failed', async () => {
    renderDetail()
    const dialog = await askDelete()
    await userEvent.click(dialog.getByRole('button', { name: 'Delete issue' }))
    fail(remove, new ApiError({ status: 500 }))
    expect(toast.error).toHaveBeenCalledWith('Could not delete WEB-12. Try again.')
    expect(screen.getByTestId('where')).toHaveTextContent('/w/acme/issues/WEB-12')
  })

  it('gives the focus back to the menu button when the question is cancelled', async () => {
    renderDetail()
    const dialog = await askDelete()
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(button('Issue actions')).toHaveFocus())
    expect(remove.mutate).not.toHaveBeenCalled()
  })

  it('offers to delete to the creator, admins and owners only', () => {
    renderDetail({ role: 'member', meId: OTHER_MEMBER.userId })
    expect(screen.queryByRole('button', { name: 'Issue actions' })).not.toBeInTheDocument()
    renderDetail({ role: 'member' })
    expect(button('Issue actions')).toBeInTheDocument()
  })

  it('is read only in an archived project, and says why', () => {
    renderDetail({ issue: { ...SAMPLE_ISSUE, project: { key: 'WEB', name: 'Website', archived: true } } })
    expect(screen.getByText(/^Website is archived\./)).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((one) => one.textContent?.trim())).toEqual(['Copy link'])
  })
})
