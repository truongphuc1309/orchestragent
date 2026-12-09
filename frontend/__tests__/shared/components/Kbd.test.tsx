import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Kbd } from '@/shared/components/Kbd'

describe('Kbd', () => {
  it('renders the key name in a kbd element', () => {
    render(<Kbd>Ctrl</Kbd>)
    const key = screen.getByText('Ctrl')
    expect(key.tagName).toBe('KBD')
    expect(key).toHaveClass('rounded-sm', 'border', 'bg-muted', 'text-2xs')
  })

  it('passes other attributes and classes on', () => {
    render(
      <Kbd title="Control key" className="ml-1">
        Ctrl
      </Kbd>,
    )
    expect(screen.getByTitle('Control key')).toHaveClass('ml-1')
  })
})
