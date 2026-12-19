import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WorkspaceAvatar } from '@/features/workspace/components/WorkspaceAvatar'

function avatar() {
  const element = document.querySelector('[data-slot="workspace-avatar"]')
  if (element === null) throw new Error('no avatar')
  return element
}

describe('WorkspaceAvatar', () => {
  it('shows the first letter of the name on the primary colour, hidden from screen readers', () => {
    render(<WorkspaceAvatar name="  studio nine" imageUrl={null} />)
    expect(avatar()).toHaveTextContent('S')
    expect(avatar()).toHaveAttribute('aria-hidden', 'true')
    expect(avatar()).toHaveClass('bg-primary', 'size-6')
  })

  it('uses the neutral colour when muted, and the size asked for', () => {
    render(<WorkspaceAvatar name="Acme" imageUrl={null} muted size={48} />)
    expect(avatar()).toHaveClass('bg-secondary', 'size-12')
    expect(avatar()).not.toHaveClass('bg-primary')
  })

  it('shows the picture, and the letter again when the picture cannot load', () => {
    render(<WorkspaceAvatar name="Acme" imageUrl="/api/workspaces/1/avatar/2" />)
    const picture = avatar().querySelector('img')
    expect(picture).toHaveAttribute('src', '/api/workspaces/1/avatar/2')
    if (picture === null) throw new Error('no picture')
    fireEvent.error(picture)
    expect(avatar().querySelector('img')).toBeNull()
    expect(avatar()).toHaveTextContent('A')
  })

  it('shows a question mark for an empty name', () => {
    render(<WorkspaceAvatar name="" imageUrl={null} />)
    expect(screen.getByText('?')).toBeInTheDocument()
  })
})
