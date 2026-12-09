import { render, screen } from '@testing-library/react'
import { Inbox } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from '@/shared/components/EmptyState'

describe('EmptyState', () => {
  it('shows a decorative icon and the title', () => {
    const { container } = render(<EmptyState icon={Inbox} title="No issues yet" />)
    expect(screen.getByText('No issues yet')).toBeInTheDocument()
    const icon = container.querySelector('svg')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon).toHaveClass('size-12', 'text-muted-foreground')
  })

  it('shows the description and the action only when given', () => {
    const { container, rerender } = render(<EmptyState icon={Inbox} title="No issues yet" />)
    expect(container.querySelectorAll('p')).toHaveLength(1)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    rerender(
      <EmptyState
        icon={Inbox}
        title="No issues yet"
        description="Create the first one."
        action={<button type="button">Create issue</button>}
      />,
    )
    expect(screen.getByText('Create the first one.')).toHaveClass('text-muted-foreground')
    expect(screen.getByRole('button', { name: 'Create issue' })).toBeInTheDocument()
  })

  it('accepts extra classes', () => {
    const { container } = render(<EmptyState icon={Inbox} title="Empty" className="py-10" />)
    expect(container.firstElementChild).toHaveClass('py-10')
    expect(container.firstElementChild).not.toHaveClass('py-4')
  })
})
