import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { NotFoundPage } from '@/pages/error/NotFoundPage'

vi.mock('@/shared/layouts/Logo', () => ({ LogoMark: ({ className }: { className?: string }) => <svg data-testid="logo-mark" className={className} /> }))

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/nope']}>
      <NotFoundPage />
    </MemoryRouter>,
  )
}

describe('NotFoundPage', () => {
  it('says the page was not found and why that may be', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByText('The address may be wrong, or the page was moved.')).toBeInTheDocument()
  })

  it('shows the large logo mark', () => {
    renderPage()
    expect(screen.getByTestId('logo-mark')).toHaveClass('size-12')
  })

  it('offers a primary button back to the start page', () => {
    renderPage()
    const link = screen.getByRole('link', { name: 'Go to the start page' })
    expect(link).toHaveAttribute('href', '/')
    expect(link).toHaveClass('bg-primary')
  })
})
