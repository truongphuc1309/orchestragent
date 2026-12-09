import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Skeleton } from '@/shared/ui/skeleton'

describe('Skeleton', () => {
  it('is a hidden placeholder that shimmers, and stops for reduced motion', () => {
    const { container } = render(<Skeleton />)
    const block = container.firstElementChild
    expect(block).toHaveAttribute('aria-hidden', 'true')
    expect(block).toHaveClass('animate-skeleton', 'motion-reduce:animate-none', 'bg-secondary')
  })

  it('takes its size from the caller', () => {
    const { container } = render(<Skeleton className="h-14 w-3/5" data-testid="row" />)
    expect(container.firstElementChild).toHaveClass('h-14', 'w-3/5')
    expect(container.firstElementChild).toHaveAttribute('data-testid', 'row')
  })
})
