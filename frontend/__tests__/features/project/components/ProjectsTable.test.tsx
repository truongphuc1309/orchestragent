import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProjectsTable } from '@/features/project/components/ProjectsTable'
import type { Project } from '@/features/project/schemas'
import type { Role } from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { fail, fakeMutation, succeed, type FakeMutation } from '../../../support/mutation'
import { ARCHIVED_PROJECT, SAMPLE_PROJECT, SAMPLE_WORKSPACE } from '../../../support/samples'

type FormProps = { project?: Project; onClose: () => void; returnFocusTo?: () => HTMLElement | undefined }

const state = vi.hoisted(() => {
  const holder: { archive: FakeMutation | null; restore: FakeMutation | null; focusTarget: string | null | undefined } = {
    archive: null,
    restore: null,
    focusTarget: null,
  }
  return holder
})

vi.mock('@/features/project/hooks', () => ({ useArchiveProject: () => state.archive, useRestoreProject: () => state.restore }))
vi.mock('@/features/project/components/ProjectFormDialog', () => ({
  ProjectFormDialog: ({ project, onClose, returnFocusTo }: FormProps) => (
    <button
      onClick={() => {
        state.focusTarget = returnFocusTo?.()?.getAttribute('aria-label')
        onClose()
      }}
    >
      Form of {project?.key}
    </button>
  ),
}))
vi.mock('@/shared/lib/time', () => ({ formatDate: (date: string) => date.slice(0, 10) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

let archive: FakeMutation
let restore: FakeMutation

beforeEach(() => {
  archive = fakeMutation()
  restore = fakeMutation()
  state.archive = archive
  state.restore = restore
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
})

function renderTable(role: Role) {
  render(
    <MemoryRouter>
      <ProjectsTable workspace={{ ...SAMPLE_WORKSPACE, role }} projects={[SAMPLE_PROJECT, ARCHIVED_PROJECT]} />
    </MemoryRouter>,
  )
}

const openMenu = (name: string) => userEvent.click(screen.getByRole('button', { name: `Project menu of ${name}` }))

describe('ProjectsTable', () => {
  it('lists name, key, issues and the day each was created, the archived one marked', () => {
    renderTable('owner')
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Key', 'Issues', 'Created', 'Actions'])
    const [, website, legacy] = screen.getAllByRole('row')
    expect(website).toHaveTextContent('WebsiteWEB02026-12-01')
    expect(legacy).toHaveTextContent('Legacy PortalArchivedLEG32026-11-05')
    expect(within(legacy ?? document.body).getByRole('link', { name: 'Legacy Portal' })).toHaveAttribute('href', '/w/acme/projects/leg')
  })

  it('shows a member no menu', () => {
    renderTable('member')
    expect(screen.getByRole('link', { name: 'Website' })).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText('Actions')).not.toBeInTheDocument()
  })

  it('lets an admin edit and archive an active project', async () => {
    renderTable('admin')
    await openMenu('Website')
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual(['Edit project', 'Archive'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Archive' }))
    expect(archive.mutate.mock.calls[0]?.[0]).toBe('WEB')
    succeed(archive, { ...SAMPLE_PROJECT, archived: true })
    expect(toast.success).toHaveBeenCalledWith('Website was archived.')
  })

  it('opens the form of the project, which gives the focus back to the menu button', async () => {
    renderTable('owner')
    await openMenu('Website')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit project' }))
    await userEvent.click(screen.getByText('Form of WEB'))
    expect(state.focusTarget).toBe('Project menu of Website')
    expect(screen.queryByText('Form of WEB')).not.toBeInTheDocument()
  })

  it('offers an archived project only Restore', async () => {
    renderTable('owner')
    await openMenu('Legacy Portal')
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual(['Restore'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Restore' }))
    expect(restore.mutate.mock.calls[0]?.[0]).toBe('LEG')
    fail(restore, new ApiError({ status: 500 }))
    expect(toast.error).toHaveBeenCalledWith('Could not restore this project. Try again.')
  })
})
