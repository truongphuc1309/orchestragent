import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActorAvatar } from '@/shared/components/ActorAvatar'

const children = vi.hoisted(() => ({
  UserAvatar: vi.fn((_props: object) => null),
  AgentAvatar: vi.fn((_props: object) => null),
}))
vi.mock('@/shared/components/UserAvatar', () => ({ UserAvatar: children.UserAvatar }))
vi.mock('@/shared/components/AgentAvatar', () => ({ AgentAvatar: children.AgentAvatar }))

describe('ActorAvatar', () => {
  beforeEach(() => {
    children.UserAvatar.mockClear()
    children.AgentAvatar.mockClear()
  })

  it('draws a person with UserAvatar', () => {
    render(<ActorAvatar actor={{ kind: 'user', name: 'Ana Silva', avatarUrl: '/a.png' }} size={32} className="ring-1" />)
    expect(children.AgentAvatar).not.toHaveBeenCalled()
    expect(children.UserAvatar.mock.calls[0]?.[0]).toEqual({
      name: 'Ana Silva',
      imageUrl: '/a.png',
      size: 32,
      className: 'ring-1',
    })
  })

  it('draws an agent with AgentAvatar and passes on whether it runs', () => {
    render(<ActorAvatar actor={{ kind: 'agent', name: 'Claude Writer' }} running />)
    expect(children.UserAvatar).not.toHaveBeenCalled()
    expect(children.AgentAvatar.mock.calls[0]?.[0]).toEqual({
      name: 'Claude Writer',
      imageUrl: undefined,
      size: 24,
      running: true,
      className: undefined,
    })
  })

  it('is 24 px by default', () => {
    render(<ActorAvatar actor={{ kind: 'user', name: 'Ana Silva' }} />)
    expect(children.UserAvatar.mock.calls[0]?.[0]).toMatchObject({ size: 24 })
  })
})
