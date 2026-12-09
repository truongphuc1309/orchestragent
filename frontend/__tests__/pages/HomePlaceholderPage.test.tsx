import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { HomePlaceholderPage } from '@/pages/HomePlaceholderPage'

vi.mock('@/shared/layouts/Logo', () => ({ Logo: () => <span>Logo</span> }))

function renderPage() {
  render(
    <MemoryRouter>
      <HomePlaceholderPage />
    </MemoryRouter>,
  )
}

describe('HomePlaceholderPage', () => {
  it('shows the logo and says the app is being rebuilt', () => {
    renderPage()
    expect(screen.getByRole('main')).toHaveTextContent('Logo')
    expect(screen.getByText('The app is being rebuilt.')).toBeInTheDocument()
  })

  it('links to the component gallery in development', () => {
    renderPage()
    expect(screen.getByRole('link', { name: 'Open the component gallery' })).toHaveAttribute('href', '/dev/components')
  })

  it('has no gallery link in a production build', () => {
    vi.stubEnv('DEV', false)
    renderPage()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
