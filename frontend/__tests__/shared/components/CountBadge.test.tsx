import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CountBadge } from '@/shared/components/CountBadge'

describe('CountBadge', () => {
  it.each([0, -3])('shows nothing for %i', (count) => {
    const { container } = render(<CountBadge count={count} />)
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    [1, '1'],
    [99, '99'],
    [100, '99+'],
    [240, '99+'],
  ])('writes %i as "%s"', (count, text) => {
    render(<CountBadge count={count} />)
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('tells screen readers the real number with its label', () => {
    render(<CountBadge count={240} label="unread" />)
    expect(screen.getByLabelText('240 unread')).toHaveTextContent('99+')
  })

  it('has no label of its own when none is given', () => {
    render(<CountBadge count={3} />)
    expect(screen.getByText('3')).not.toHaveAttribute('aria-label')
  })

  it('is a round primary pill and accepts extra classes', () => {
    render(<CountBadge count={3} className="ml-auto" />)
    expect(screen.getByText('3')).toHaveClass('rounded-full', 'bg-primary', 'text-primary-foreground', 'ml-auto')
  })
})
