import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CardPage } from '@/shared/layouts/CardPage'

vi.mock('@/shared/layouts/Logo', () => ({ Logo: () => <span>Logo</span> }))

describe('CardPage', () => {
  it('centres a raised card with the logo on the muted background', () => {
    render(<CardPage>Content</CardPage>)
    const main = screen.getByRole('main')
    expect(main).toHaveClass('min-h-svh', 'bg-muted', 'items-center', 'justify-center')
    const card = main.querySelector('[data-slot="card-page"]')
    expect(card).toHaveClass('bg-card', 'shadow-raised', 'rounded-md', 'p-6', 'max-w-[400px]')
    expect(card).toHaveTextContent('LogoContent')
  })

  it('is 480 px wide for the device page', () => {
    render(<CardPage width="md">Content</CardPage>)
    expect(screen.getByRole('main').querySelector('[data-slot="card-page"]')).toHaveClass('max-w-[480px]')
  })

  it('accepts extra classes', () => {
    render(<CardPage className="gap-6">Content</CardPage>)
    expect(screen.getByRole('main').querySelector('[data-slot="card-page"]')).toHaveClass('gap-6')
  })
})
