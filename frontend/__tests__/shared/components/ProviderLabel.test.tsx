import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProviderLabel } from '@/shared/components/ProviderLabel'

function iconClass(container: HTMLElement) {
  return container.querySelector('svg')?.getAttribute('class') ?? ''
}

describe('ProviderLabel', () => {
  it('shows the name the daemon reported', () => {
    render(<ProviderLabel name="Claude Code" icon="sparkles" />)
    expect(screen.getByText('Claude Code')).toHaveClass('text-xs', 'text-muted-foreground')
  })

  it.each([
    ['sparkles', 'lucide-sparkles'],
    ['terminal', 'lucide-terminal'],
    ['pi', 'lucide-pi'],
  ])('draws the icon key %s', (key, icon) => {
    const { container } = render(<ProviderLabel name="Provider" icon={key} />)
    expect(iconClass(container)).toContain(icon)
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it.each([['not-a-known-icon'], [null], [undefined]])('falls back to a generic terminal for icon %s', (key) => {
    const { container } = render(<ProviderLabel name="Some New CLI" icon={key} />)
    expect(iconClass(container)).toContain('lucide-square-terminal')
  })

  it('accepts extra classes', () => {
    render(<ProviderLabel name="Codex" className="ml-auto" />)
    expect(screen.getByText('Codex')).toHaveClass('ml-auto')
  })
})
