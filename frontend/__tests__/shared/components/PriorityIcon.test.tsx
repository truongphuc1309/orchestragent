import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PriorityIcon } from '@/shared/components/PriorityIcon'
import type { Priority } from '@constants/priority'

const EXPECTED: [Priority, string, string][] = [
  ['urgent', 'Urgent', 'text-priority-urgent'],
  ['high', 'High', 'text-priority-high'],
  ['medium', 'Medium', 'text-priority-medium'],
  ['low', 'Low', 'text-priority-low'],
  ['none', 'None', 'text-priority-none'],
]

describe('PriorityIcon', () => {
  it.each(EXPECTED)('names the %s priority for screen readers when the label is hidden', (priority, label) => {
    render(<PriorityIcon priority={priority} />)
    expect(screen.getByText('Priority: ' + label)).toHaveClass('sr-only')
  })

  it.each(EXPECTED)('colours the %s icon with its token', (priority, _label, colour) => {
    const { container } = render(<PriorityIcon priority={priority} />)
    const icon = container.querySelector('svg')
    expect(icon).toHaveClass(colour)
    expect(icon).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows the label next to the icon when asked', () => {
    render(<PriorityIcon priority="high" showLabel />)
    expect(screen.getByText('High')).not.toHaveClass('sr-only')
    expect(screen.queryByText('Priority: High')).not.toBeInTheDocument()
  })

  it('has a tooltip title and accepts extra classes', () => {
    render(<PriorityIcon priority="low" className="ml-2" />)
    expect(screen.getByTitle('Priority: Low')).toHaveClass('ml-2')
  })
})
