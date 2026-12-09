import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AgentAvatar } from '@/shared/components/AgentAvatar'

describe('AgentAvatar', () => {
  it('always says it is an agent and wears the violet ring', () => {
    render(<AgentAvatar name="Claude Writer" />)
    const avatar = screen.getByRole('img', { name: 'Claude Writer (agent)' })
    expect(avatar).toHaveClass('border-agent', 'bg-discovery-subtle', 'text-discovery')
    expect(avatar).toHaveAttribute('title', 'Claude Writer (agent)')
  })

  it('is 24 px by default and takes another size of the design', () => {
    const { rerender } = render(<AgentAvatar name="Claude Writer" />)
    expect(screen.getByRole('img')).toHaveStyle({ width: '24px', height: '24px' })
    rerender(<AgentAvatar name="Claude Writer" size={48} />)
    expect(screen.getByRole('img')).toHaveStyle({ width: '48px', height: '48px' })
  })

  it('shows a robot sized to the avatar when there is no picture', () => {
    const { container } = render(<AgentAvatar name="Claude Writer" size={48} />)
    const robot = container.querySelector('svg')
    expect(robot).toHaveAttribute('aria-hidden', 'true')
    expect(robot).toHaveStyle({ width: '26px', height: '26px' })
    expect(container.querySelector('img')).toBeNull()
  })

  it('shows the picture, and falls back to the robot when it cannot load', () => {
    const { container } = render(<AgentAvatar name="Claude Writer" imageUrl="/api/agents/1/avatar/2" />)
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', '/api/agents/1/avatar/2')
    expect(img).toHaveAttribute('alt', '')
    fireEvent.error(img ?? document.body)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('tells that the agent is running, with a pulsing dot that stops for reduced motion', () => {
    const { container } = render(<AgentAvatar name="Claude Writer" running />)
    expect(screen.getByRole('img', { name: 'Claude Writer (agent, running)' })).toBeInTheDocument()
    const dot = container.querySelector('[data-slot="agent-running"]')
    expect(dot).toHaveAttribute('aria-hidden', 'true')
    expect(dot).toHaveClass('animate-agent-pulse', 'motion-reduce:animate-none')
  })

  it('has no running dot while idle', () => {
    const { container } = render(<AgentAvatar name="Claude Writer" />)
    expect(container.querySelector('[data-slot="agent-running"]')).toBeNull()
  })

  it('shows only the first letter of a badge, in capitals', () => {
    render(<AgentAvatar name="Claude Writer" size={96} badge="claude" />)
    expect(screen.getByText('C')).toHaveAttribute('aria-hidden', 'true')
  })

  it('accepts extra classes', () => {
    render(<AgentAvatar name="Claude Writer" className="shadow-raised" />)
    expect(screen.getByRole('img')).toHaveClass('shadow-raised', 'rounded-full')
  })
})
