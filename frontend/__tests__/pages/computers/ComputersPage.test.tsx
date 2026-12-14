import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ComputersPage } from '@/pages/computers/ComputersPage'

vi.mock('@/features/auth', () => ({ AccountMenu: () => <button type="button">Account</button> }))
vi.mock('@/features/computer', () => ({
  ConnectedComputers: () => <p>Computer list</p>,
  ConnectComputerGuide: () => <p>Guide</p>,
}))
vi.mock('@/shared/layouts/Logo', () => ({ Logo: () => <span>Logo</span> }))

function renderPage() {
  render(
    <MemoryRouter>
      <ComputersPage />
    </MemoryRouter>,
  )
}

describe('ComputersPage', () => {
  it('explains what a computer is', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Computers' })).toBeInTheDocument()
    expect(
      screen.getByText('A computer runs your agents. Install the program, run orchestragent login, and start it.'),
    ).toBeInTheDocument()
  })

  it('lists the connected computers, then the guide', () => {
    renderPage()
    const section = screen.getByRole('region', { name: 'Your connected computers' })
    expect(section).toHaveTextContent('Computer list')
    const guide = screen.getByText('Guide')
    expect(section.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('has the account menu and a way back to the start page', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start page' })).toHaveAttribute('href', '/')
  })
})
