import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { WorkspaceSwitcher } from '@/features/workspace/components/WorkspaceSwitcher'
import type { Workspace } from '@/features/workspace/schemas'
import { OTHER_WORKSPACE, SAMPLE_WORKSPACE } from '../../../support/samples'
import { Where } from '../../../support/where'

vi.mock('@/features/workspace/components/CreateWorkspaceDialog', () => ({
  CreateWorkspaceDialog: ({ open }: { open: boolean }) => (open ? <p>Create dialog open</p> : null),
}))
vi.mock('@/features/workspace/components/WorkspaceAvatar', () => ({
  WorkspaceAvatar: ({ name, muted }: { name: string; muted?: boolean }) => (
    <span>{`avatar ${name}${muted === true ? ' muted' : ''}`}</span>
  ),
}))

const ACME: Workspace = { ...SAMPLE_WORKSPACE }
const NINE: Workspace = { ...OTHER_WORKSPACE }

function renderSwitcher(collapsed = false) {
  render(
    <MemoryRouter initialEntries={['/w/acme/settings']}>
      <WorkspaceSwitcher workspaces={[ACME, NINE]} current={ACME} collapsed={collapsed} />
      <Where />
    </MemoryRouter>,
  )
}

describe('WorkspaceSwitcher', () => {
  it('names the open workspace', () => {
    renderSwitcher()
    expect(screen.getByRole('button', { name: 'Workspace: Acme' })).toHaveTextContent('Acme')
  })

  it('shows only the picture when collapsed', () => {
    renderSwitcher(true)
    const trigger = screen.getByRole('button', { name: 'Workspace: Acme' })
    expect(trigger).toHaveTextContent(/^avatar Acme$/)
  })

  it('lists every workspace, the open one ticked, and opens My Issues of the chosen one', async () => {
    renderSwitcher()
    await userEvent.click(screen.getByRole('button', { name: 'Workspace: Acme' }))
    expect(screen.getByText('Workspaces')).toBeInTheDocument()
    const items = screen.getAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'avatar AcmeAcme',
      'avatar Studio Nine mutedStudio Nine',
      'Create workspace',
    ])
    expect(items[0]).toHaveAttribute('aria-current', 'true')
    expect(screen.getByLabelText('Open now')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('menuitem', { name: /Studio Nine/ }))
    expect(screen.getByTestId('where')).toHaveTextContent('/w/sn/my-issues')
  })

  it('opens the create dialog', async () => {
    renderSwitcher()
    await userEvent.click(screen.getByRole('button', { name: 'Workspace: Acme' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Create workspace' }))
    expect(screen.getByText('Create dialog open')).toBeInTheDocument()
  })

  it('works with the keyboard', async () => {
    renderSwitcher()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Workspace: Acme' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(screen.getByTestId('where')).toHaveTextContent('/w/sn/my-issues')
  })
})
