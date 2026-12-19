import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { UserAvatar } from '@/shared/components/UserAvatar'

function colourOf(element: Element) {
  return [...element.classList].filter((name) => name.startsWith('bg-avatar-'))
}

describe('UserAvatar', () => {
  it('shows initials on a colour and names the person', () => {
    render(<UserAvatar name="Ana Silva" />)
    const avatar = screen.getByRole('img', { name: 'Ana Silva' })
    expect(avatar).toHaveTextContent('AS')
    expect(avatar).toHaveAttribute('title', 'Ana Silva')
    expect(colourOf(avatar)).toHaveLength(1)
    expect(colourOf(avatar)[0]).toMatch(/^bg-avatar-[1-4]$/)
  })

  it('gives the same name the same colour', () => {
    const { rerender } = render(<UserAvatar name="Minh Tran" />)
    const first = colourOf(screen.getByRole('img'))
    rerender(<UserAvatar name="Minh Tran" size={48} />)
    expect(colourOf(screen.getByRole('img'))).toEqual(first)
  })

  it('is 24 px by default and scales the initials with the size', () => {
    const { rerender } = render(<UserAvatar name="Ana Silva" />)
    expect(screen.getByRole('img')).toHaveStyle({ width: '24px', height: '24px', fontSize: '10px' })
    rerender(<UserAvatar name="Ana Silva" size={96} />)
    expect(screen.getByRole('img')).toHaveStyle({ width: '96px', height: '96px', fontSize: '38px' })
  })

  it('hides the initials from screen readers, since the label already names the person', () => {
    render(<UserAvatar name="Ana Silva" />)
    expect(screen.getByText('AS')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows the picture without a colour, and falls back to initials when it cannot load', () => {
    const { container } = render(<UserAvatar name="Ana Silva" imageUrl="/api/users/1/avatar/2" />)
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', '/api/users/1/avatar/2')
    expect(img).toHaveAttribute('alt', '')
    expect(colourOf(screen.getByRole('img'))).toEqual([])
    fireEvent.error(img ?? document.body)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByRole('img', { name: 'Ana Silva' })).toHaveTextContent('AS')
    expect(colourOf(screen.getByRole('img'))).toHaveLength(1)
  })

  it('tries again with the next picture after one that could not load', () => {
    const { container, rerender } = render(<UserAvatar name="Ana Silva" imageUrl="/api/users/1/avatar/2" />)
    fireEvent.error(container.querySelector('img') ?? document.body)
    rerender(<UserAvatar name="Ana Silva" imageUrl="/api/users/1/avatar/3" />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/api/users/1/avatar/3')
  })

  it('treats an empty picture address as no picture', () => {
    const { container } = render(<UserAvatar name="Ana Silva" imageUrl="" />)
    expect(container.querySelector('img')).toBeNull()
  })

  it('accepts extra classes', () => {
    render(<UserAvatar name="Ana Silva" className="ring-2" />)
    expect(screen.getByRole('img')).toHaveClass('ring-2', 'rounded-full')
  })
})
