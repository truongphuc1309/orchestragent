import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActorChip } from '@/shared/components/ActorChip'

const ActorAvatar = vi.hoisted(() => vi.fn((_props: object) => <span data-testid="actor-avatar" />))
vi.mock('@/shared/components/ActorAvatar', () => ({ ActorAvatar }))

describe('ActorChip', () => {
  beforeEach(() => ActorAvatar.mockClear())

  it('shows a person with a 16 px avatar on the secondary surface', () => {
    const actor = { kind: 'user', name: 'Ana Silva' } as const
    render(<ActorChip actor={actor} />)
    const chip = screen.getByText('Ana Silva')
    expect(chip).toHaveAttribute('data-kind', 'user')
    expect(chip).toHaveClass('h-6', 'bg-secondary')
    expect(chip).toContainElement(screen.getByTestId('actor-avatar'))
    expect(ActorAvatar.mock.calls[0]?.[0]).toEqual({ actor, size: 16 })
  })

  it('shows an agent in the discovery tone', () => {
    render(<ActorChip actor={{ kind: 'agent', name: 'Claude Writer' }} />)
    const chip = screen.getByText('Claude Writer')
    expect(chip).toHaveAttribute('data-kind', 'agent')
    expect(chip).toHaveClass('bg-discovery-subtle', 'text-discovery', 'font-semibold')
    expect(chip).not.toHaveClass('bg-secondary')
  })

  it('accepts extra classes', () => {
    render(<ActorChip actor={{ kind: 'user', name: 'Ana Silva' }} className="max-w-40" />)
    expect(screen.getByText('Ana Silva')).toHaveClass('max-w-40')
  })
})
