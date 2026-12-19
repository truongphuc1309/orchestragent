import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { StatusLozenge } from '@/features/status/components/StatusLozenge'

vi.mock('@/shared/components/Lozenge', () => ({
  Lozenge: ({ tone, children }: { tone: string; children: string }) => <span data-tone={tone}>{children}</span>,
}))

describe('StatusLozenge', () => {
  it('shows the name in the tone of the colour', () => {
    render(<StatusLozenge status={{ name: 'Code review', color: 'purple' }} />)
    expect(screen.getByText('Code review')).toHaveAttribute('data-tone', 'discovery')
  })
})
