import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActorName } from '@/shared/components/ActorName'

const ActorAvatar = vi.hoisted(() => vi.fn((_props: object) => <span data-testid="actor-avatar" />))
vi.mock('@/shared/components/ActorAvatar', () => ({ ActorAvatar }))
vi.mock('@/shared/components/Lozenge', () => ({
  Lozenge: ({ tone, children }: { tone?: string; children?: ReactNode }) => <span data-testid="lozenge" data-tone={tone}>{children}</span>,
}))

describe('ActorName', () => {
  beforeEach(() => ActorAvatar.mockClear())

  it('shows a 24 px avatar and the bold name', () => {
    const actor = { kind: 'user', name: 'Ana Silva' } as const
    render(<ActorName actor={actor} />)
    expect(screen.getByText('Ana Silva')).toHaveClass('font-semibold')
    expect(screen.getByTestId('actor-avatar')).toBeInTheDocument()
    expect(ActorAvatar.mock.calls[0]?.[0]).toEqual({ actor, size: 24 })
  })

  it('adds the discovery "Agent" lozenge for an agent', () => {
    render(<ActorName actor={{ kind: 'agent', name: 'Claude Writer' }} />)
    const lozenge = screen.getByTestId('lozenge')
    expect(lozenge).toHaveTextContent('Agent')
    expect(lozenge).toHaveAttribute('data-tone', 'discovery')
  })

  it('has no lozenge for a person', () => {
    render(<ActorName actor={{ kind: 'user', name: 'Ana Silva' }} />)
    expect(screen.queryByTestId('lozenge')).not.toBeInTheDocument()
  })

  it('accepts extra classes', () => {
    const { container } = render(<ActorName actor={{ kind: 'user', name: 'Ana Silva' }} className="text-xs" />)
    expect(container.firstElementChild).toHaveClass('inline-flex', 'text-xs')
  })
})
