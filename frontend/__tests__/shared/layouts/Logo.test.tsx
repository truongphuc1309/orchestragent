import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Logo, LogoMark } from '@/shared/layouts/Logo'

describe('LogoMark', () => {
  it('is decorative and drawn as three arcs in the three logo colours', () => {
    const { container } = render(<LogoMark />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    const arcs = [...container.querySelectorAll('circle')].map((arc) => arc.getAttribute('class'))
    expect(arcs).toEqual(['stroke-logo-3', 'stroke-logo-1', 'stroke-logo-2'])
  })

  it('is 32 px unless the caller sets another size', () => {
    const { container, rerender } = render(<LogoMark />)
    expect(container.querySelector('svg')).toHaveClass('size-8')
    rerender(<LogoMark className="size-12" />)
    expect(container.querySelector('svg')).toHaveClass('size-12')
    expect(container.querySelector('svg')).not.toHaveClass('size-8')
  })
})

describe('Logo', () => {
  it('shows the mark next to the product name', () => {
    const { container } = render(<Logo className="mx-auto" />)
    expect(screen.getByText('Orchestragent')).toBeInTheDocument()
    expect(container.querySelector('svg')).not.toBeNull()
    expect(container.firstElementChild).toHaveClass('mx-auto')
  })
})
