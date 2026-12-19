import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CreateWorkspaceDialog } from '@/features/workspace/components/CreateWorkspaceDialog'
import { SAMPLE_WORKSPACE } from '../../../support/samples'
import { Where } from '../../../support/where'

const state = vi.hoisted(() => {
  const holder: { onCreated: ((workspace: unknown) => void) | null } = { onCreated: null }
  return holder
})

vi.mock('@/features/workspace/components/CreateWorkspaceForm', () => ({
  CreateWorkspaceForm: ({ onCreated, extra }: { onCreated: (workspace: unknown) => void; extra?: ReactNode }) => {
    state.onCreated = onCreated
    return (
      <div>
        <p>The create form</p>
        {extra}
      </div>
    )
  },
}))

function renderDialog(open: boolean, onOpenChange = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/w/sn/issues']}>
      <CreateWorkspaceDialog open={open} onOpenChange={onOpenChange} />
      <Where />
    </MemoryRouter>,
  )
  return onOpenChange
}

describe('CreateWorkspaceDialog', () => {
  it('shows nothing while closed', () => {
    renderDialog(false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('holds the create form under its title', () => {
    renderDialog(true)
    expect(screen.getByRole('dialog', { name: 'Create workspace' })).toHaveAccessibleDescription(
      'A workspace is where your team, projects, issues and agents live.',
    )
    expect(screen.getByText('The create form')).toBeInTheDocument()
  })

  it('opens the new workspace and closes', () => {
    const onOpenChange = renderDialog(true)
    state.onCreated?.(SAMPLE_WORKSPACE)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    return vi.waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/w/acme/my-issues'))
  })

  it('closes with Cancel', async () => {
    const onOpenChange = renderDialog(true)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
