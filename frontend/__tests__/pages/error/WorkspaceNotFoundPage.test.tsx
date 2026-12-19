import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { WorkspaceNotFoundPage } from '@/pages/error/WorkspaceNotFoundPage'

vi.mock('@/features/auth', () => ({ SignedInBar: () => <header>Signed-in bar</header> }))

describe('WorkspaceNotFoundPage', () => {
  it('names the address, leads to the own workspace and hints at invitations', () => {
    render(
      <MemoryRouter initialEntries={['/w/GLOBEX/issues']}>
        <Routes>
          <Route path="/w/:key/*" element={<WorkspaceNotFoundPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('banner')).toHaveTextContent('Signed-in bar')
    expect(screen.getByRole('heading', { level: 1, name: 'Workspace not found' })).toBeInTheDocument()
    expect(screen.getByText(/There is no workspace at/)).toHaveTextContent(
      'There is no workspace at /w/globex, or you are not a member of it.',
    )
    expect(screen.getByRole('link', { name: 'Go to my workspace' })).toHaveAttribute('href', '/')
    expect(screen.getByText('Expecting an invitation? It is sent to the email you sign in with.')).toBeInTheDocument()
  })
})
