import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Separator } from '@/shared/ui/separator'

describe('Separator', () => {
  it('is a decorative horizontal line by default', () => {
    const { container } = render(<Separator />)
    const line = container.firstElementChild
    expect(line).toHaveAttribute('role', 'none')
    expect(line).toHaveAttribute('data-orientation', 'horizontal')
    expect(line).toHaveClass('bg-border', 'data-[orientation=horizontal]:h-px')
  })

  it('can be a real vertical separator for screen readers', () => {
    render(<Separator decorative={false} orientation="vertical" />)
    const line = screen.getByRole('separator')
    expect(line).toHaveAttribute('aria-orientation', 'vertical')
    expect(line).toHaveAttribute('data-orientation', 'vertical')
  })

  it('accepts extra classes', () => {
    const { container } = render(<Separator className="my-2" />)
    expect(container.firstElementChild).toHaveClass('my-2')
  })
})
