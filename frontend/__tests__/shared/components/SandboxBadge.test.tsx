import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SandboxBadge } from '@/shared/components/SandboxBadge'

describe('SandboxBadge', () => {
  it('names the sandbox driver in muted text', () => {
    render(<SandboxBadge driver="bwrap" />)
    const badge = screen.getByText('Sandbox: bwrap')
    expect(badge).toHaveClass('text-muted-foreground')
    expect(badge).not.toHaveAttribute('data-state')
    expect(badge.querySelector('svg')).toHaveClass('lucide-shield')
  })

  it('shows a missing sandbox as a warning, never as nothing', () => {
    render(<SandboxBadge driver={null} />)
    const badge = screen.getByText('Sandbox: off')
    expect(badge).toHaveAttribute('data-state', 'off')
    expect(badge).toHaveClass('bg-warning-subtle', 'text-warning')
    expect(badge.querySelector('svg')).toHaveClass('lucide-shield-off')
  })

  it('accepts extra classes in both states', () => {
    const { rerender } = render(<SandboxBadge driver="seatbelt" className="ml-2" />)
    expect(screen.getByText('Sandbox: seatbelt')).toHaveClass('ml-2')
    rerender(<SandboxBadge driver={null} className="ml-2" />)
    expect(screen.getByText('Sandbox: off')).toHaveClass('ml-2')
  })
})
