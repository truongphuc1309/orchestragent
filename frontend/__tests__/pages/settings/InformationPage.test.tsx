import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Workspace } from '@/features/workspace'
import { InformationPage } from '@/pages/settings/InformationPage'
import { SAMPLE_WORKSPACE } from '../../support/samples'

const ACME: Workspace = { ...SAMPLE_WORKSPACE }

vi.mock('@/features/workspace', () => ({
  useCurrentWorkspace: () => ACME,
  WorkspaceInformation: ({ workspace }: { workspace: Workspace }) => <p>Form of {workspace.name}</p>,
  WorkspaceOverview: ({ workspace }: { workspace: Workspace }) => <p>Overview of {workspace.name}</p>,
}))

describe('InformationPage', () => {
  it('puts the form and the overview of the current workspace under the title', () => {
    render(<InformationPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Information' })).toBeInTheDocument()
    expect(screen.getByText('General information about this workspace.')).toBeInTheDocument()
    expect(screen.getByText('Form of Acme')).toBeInTheDocument()
    expect(screen.getByText('Overview of Acme')).toBeInTheDocument()
  })
})
