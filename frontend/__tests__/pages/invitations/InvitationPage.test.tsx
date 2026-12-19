import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { InvitationPage } from '@/pages/invitations/InvitationPage'

vi.mock('@/features/auth', () => ({ SignedInBar: () => <header>Signed-in bar</header> }))
vi.mock('@/features/workspace', () => ({
  InvitationView: ({ invitationId }: { invitationId: string }) => <p>Invitation {invitationId}</p>,
}))

describe('InvitationPage', () => {
  it('shows the invitation of the address under the signed-in bar', () => {
    render(
      <MemoryRouter initialEntries={['/invitations/abc']}>
        <Routes>
          <Route path="/invitations/:invitationId" element={<InvitationPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('banner')).toHaveTextContent('Signed-in bar')
    expect(screen.getByRole('main')).toHaveTextContent('Invitation abc')
  })
})
