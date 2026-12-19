import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps, ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CreateIssueDialog } from '@/features/issue/components/CreateIssueDialog'
import type { IssueChoices } from '@/features/issue/hooks'
import type { Workspace } from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { OTHER_MEMBER, SAMPLE_CHOICES, SAMPLE_ISSUE, SAMPLE_PROJECT, SAMPLE_STATUSES, SAMPLE_WORKSPACE } from '../../../support/samples'
import { Where } from '../../../support/where'

const state = vi.hoisted(() => {
  const holder: {
    create: FakeMutation | null
    choices: { choices: IssueChoices | undefined; error: Error | null }
    retry: ReturnType<typeof vi.fn>
  } = { create: null, choices: { choices: undefined, error: null }, retry: vi.fn() }
  return holder
})

vi.mock('@/features/issue/hooks', () => ({
  useCreateIssue: () => state.create,
  useIssueChoices: () => ({ ...state.choices, retry: state.retry }),
}))
vi.mock('@/features/project', () => ({ canManageProjects: (role: string) => role !== 'member' }))
vi.mock('@/features/workspace', () => ({ workspacePath: (key: string) => `/w/${key.toLowerCase()}` }))
vi.mock('@/features/status', () => ({ StatusLozenge: ({ status }: { status: { name: string } }) => <span>{status.name}</span> }))
vi.mock('@/shared/components/MarkdownEditor', () => ({
  MarkdownEditor: ({
    onChange,
    onSubmit,
    ...props
  }: Omit<ComponentProps<'textarea'>, 'onChange' | 'onSubmit'> & { onChange: (text: string) => void; onSubmit: () => void }) => (
    <>
      <textarea {...props} onChange={(event) => onChange(event.target.value)} />
      <button type="button" onClick={onSubmit}>
        Ctrl Enter
      </button>
    </>
  ),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() } }))

const API = { ...SAMPLE_PROJECT, id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b7a03', key: 'API', name: 'Public API' }
const TWO_PROJECTS = { ...SAMPLE_CHOICES, projects: [API, SAMPLE_PROJECT] }
const SENT = {
  project: 'WEB',
  title: 'Add dark mode',
  description: '',
  statusId: SAMPLE_STATUSES[0].id,
  priority: 'none',
  assigneeId: null,
}

let create: FakeMutation
const onClose = vi.fn()

beforeEach(() => {
  create = fakeMutation()
  state.create = create
  state.choices = { choices: SAMPLE_CHOICES, error: null }
  state.retry = vi.fn()
  onClose.mockClear()
  vi.mocked(toast.success).mockClear()
})

const dialog = (workspace: Workspace, projectKey?: string) => (
  <MemoryRouter initialEntries={['/w/acme/issues']}>
    <CreateIssueDialog workspace={workspace} projectKey={projectKey} onClose={onClose} />
    <Where />
  </MemoryRouter>
)
const open = (projectKey?: string) => render(dialog({ ...SAMPLE_WORKSPACE }, projectKey))
const title = () => screen.getByRole('textbox', { name: 'Title' })
const text = () => screen.getByRole('textbox', { name: 'Description' })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const submit = () => userEvent.click(button('Create'))

describe('CreateIssueDialog', () => {
  it('starts at the title, in the first "to do" status, without priority and assignee', async () => {
    open()
    expect(title()).toHaveFocus()
    for (const field of ['Project: Website', 'Status: To do', 'Priority: None', 'Assignee: Unassigned']) {
      expect(button(field)).toBeInTheDocument()
    }
    await userEvent.type(title(), ' Add dark mode {Enter}')
    expect(create.mutate.mock.calls[0]?.[0]).toEqual(SENT)
  })

  it('sends everything that was chosen', async () => {
    open()
    await userEvent.type(title(), 'Add dark mode')
    await userEvent.type(text(), 'For **everyone**')
    await userEvent.click(button(/^Status/))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'In Progress' }))
    await userEvent.click(button(/^Priority/))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'High' }))
    await userEvent.click(button(/^Assignee/))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Lena Kowalski' }))
    await userEvent.click(button('Ctrl Enter'))
    expect(create.mutate.mock.calls[0]?.[0]).toEqual({
      ...SENT,
      description: 'For **everyone**',
      statusId: SAMPLE_STATUSES[1].id,
      priority: 'high',
      assigneeId: OTHER_MEMBER.userId,
    })
  })

  it('takes the project of the page it was opened on', () => {
    state.choices.choices = TWO_PROJECTS
    open('WEB')
    expect(button('Project: Website')).toBeInTheDocument()
  })

  it('asks for the project when there are several, because an issue cannot move', async () => {
    state.choices.choices = TWO_PROJECTS
    open()
    await userEvent.type(title(), 'Add dark mode')
    await submit()
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a project.')
    expect(create.mutate).not.toHaveBeenCalled()
    await userEvent.click(button('Project: none chosen'))
    await userEvent.click(screen.getByRole('menuitemradio', { name: /Website/ }))
    await submit()
    expect(create.mutate.mock.calls[0]?.[0]).toEqual(SENT)
  })

  it('asks for the project on the page of an archived one', () => {
    state.choices.choices = TWO_PROJECTS
    open('LEG')
    expect(button('Project: none chosen')).toBeInTheDocument()
  })

  it('says what is wrong and sends nothing', async () => {
    open()
    expect(title()).not.toBeInvalid()
    await submit()
    expect(title()).toHaveAccessibleDescription('Title must be 1 to 200 characters.')
    await userEvent.type(title(), 'Add dark mode')
    await userEvent.click(text())
    await userEvent.paste('a'.repeat(20_001))
    expect(text()).toHaveAccessibleDescription('Description must be at most 20,000 characters.')
    await submit()
    expect(create.mutate).not.toHaveBeenCalled()
  })

  it('closes and says so, with a link to the new issue', async () => {
    vi.mocked(toast.success).mockReturnValue(7)
    open()
    await userEvent.type(title(), 'Add dark mode')
    await submit()
    expect(onClose).not.toHaveBeenCalled()
    succeed(create, SAMPLE_ISSUE)
    expect(onClose).toHaveBeenCalledOnce()
    const said = vi.mocked(toast.success).mock.calls[0]?.[0]
    render(<>{said}</>)
    const link = screen.getByText('WEB-12')
    expect(link).toHaveAttribute('href', '/w/acme/issues/WEB-12')
    // Not userEvent: the dialog is still there (its parent is a fake), and Radix blocks the pointer outside it.
    fireEvent.click(link)
    expect(toast.dismiss).toHaveBeenCalledExactlyOnceWith(7)
    expect(screen.getByTestId('where')).toHaveTextContent('/w/acme/issues/WEB-12')
  })

  it('stays open for another one: text gone, choices kept', async () => {
    open()
    await userEvent.type(title(), 'Add dark mode')
    await userEvent.type(text(), 'Text')
    await userEvent.click(button(/^Priority/))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'High' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Create another' }))
    await submit()
    succeed(create, SAMPLE_ISSUE)
    expect(onClose).not.toHaveBeenCalled()
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'WEB-12' })).toHaveAttribute('href', '/w/acme/issues/WEB-12')
    expect(title()).toHaveValue('')
    expect(title()).toHaveFocus()
    expect(title()).not.toBeInvalid()
    expect(text()).toHaveValue('')
    expect(button('Priority: High')).toBeInTheDocument()
  })

  it.each([
    [new ApiError({ status: 409, code: 'project.archived', detail: 'The project is archived.' }), 'The project is archived.'],
    [new ApiError({ status: 0 }), /The issue may have been created: look at All issues before you try again\./],
    [new ApiError({ status: 503 }), /may have been created/],
  ])('keeps the text after a failure: %s', async (error, message) => {
    const { rerender } = open()
    await userEvent.type(title(), 'Add dark mode')
    await submit()
    create.error = error
    rerender(dialog({ ...SAMPLE_WORKSPACE }))
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(title()).toHaveValue('Add dark mode')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('sends one request, however often it is asked', async () => {
    const { rerender } = open()
    await userEvent.type(title(), 'Add dark mode{Enter}')
    create.isPending = true
    rerender(dialog({ ...SAMPLE_WORKSPACE }))
    await userEvent.type(title(), '{Enter}')
    await userEvent.click(button('Ctrl Enter'))
    expect(button(/Create$/)).toBeDisabled()
    expect(create.mutate).toHaveBeenCalledOnce()
  })

  it.each([
    ['owner', true],
    ['admin', true],
    ['member', false],
  ] as const)('tells an %s that there is no project yet', async (role, leads) => {
    state.choices.choices = { ...SAMPLE_CHOICES, projects: [] }
    render(dialog({ ...SAMPLE_WORKSPACE, role }))
    const box = within(screen.getByRole('dialog', { name: 'Create issue' }))
    expect(box.getByText('Create a project first.')).toBeInTheDocument()
    expect(box.queryByRole('textbox')).not.toBeInTheDocument()
    expect(box.queryByText(/Owners and admins can create one\./) === null).toBe(leads)
    const link = box.queryByRole('link', { name: 'Go to Projects' })
    if (!leads) expect(link).not.toBeInTheDocument()
    else {
      await userEvent.click(box.getByRole('link', { name: 'Go to Projects' }))
      expect(onClose).toHaveBeenCalledOnce()
      expect(screen.getByTestId('where')).toHaveTextContent('/w/acme/projects')
    }
  })

  it('waits for the choices, then gives the focus to the title', async () => {
    state.choices.choices = undefined
    const { rerender } = open()
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
    state.choices = { choices: SAMPLE_CHOICES, error: null }
    const loaded: ReactElement = dialog({ ...SAMPLE_WORKSPACE })
    rerender(loaded)
    await waitFor(() => expect(title()).toHaveFocus())
  })

  it('offers to try again when the choices cannot load', async () => {
    state.choices = { choices: undefined, error: new ApiError({ status: 500 }) }
    open()
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the projects, statuses and members.')
    await userEvent.click(button('Try again'))
    expect(state.retry).toHaveBeenCalledOnce()
  })

  it('closes with Cancel and Escape', async () => {
    open()
    await userEvent.click(button('Cancel'))
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
