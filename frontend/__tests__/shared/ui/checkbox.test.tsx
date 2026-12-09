import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from '@/shared/ui/checkbox'

describe('Checkbox', () => {
  it('is an unchecked checkbox by default', () => {
    render(<Checkbox aria-label="Notify me" />)
    const box = screen.getByRole('checkbox', { name: 'Notify me' })
    expect(box).not.toBeChecked()
    expect(box).toHaveAttribute('data-state', 'unchecked')
    expect(box).toHaveClass('size-4', 'border-input')
  })

  it('toggles on click and reports the new value', async () => {
    const onCheckedChange = vi.fn()
    render(<Checkbox aria-label="Notify me" onCheckedChange={onCheckedChange} />)
    const box = screen.getByRole('checkbox')
    await userEvent.click(box)
    expect(box).toBeChecked()
    expect(box).toHaveAttribute('data-state', 'checked')
    expect(onCheckedChange).toHaveBeenLastCalledWith(true)
    await userEvent.click(box)
    expect(onCheckedChange).toHaveBeenLastCalledWith(false)
  })

  it('shows the check mark only when checked', () => {
    const { container, rerender } = render(<Checkbox aria-label="Notify me" checked={false} />)
    expect(container.querySelector('[data-slot="checkbox-indicator"]')).toBeNull()
    rerender(<Checkbox aria-label="Notify me" checked />)
    expect(container.querySelector('[data-slot="checkbox-indicator"] svg')).not.toBeNull()
  })

  it('cannot be toggled when disabled', async () => {
    const onCheckedChange = vi.fn()
    render(<Checkbox aria-label="Notify me" disabled onCheckedChange={onCheckedChange} />)
    await userEvent.click(screen.getByRole('checkbox'))
    expect(onCheckedChange).not.toHaveBeenCalled()
    expect(screen.getByRole('checkbox')).toBeDisabled()
  })

  it('accepts extra classes', () => {
    render(<Checkbox aria-label="Notify me" className="mt-1" />)
    expect(screen.getByRole('checkbox')).toHaveClass('mt-1')
  })
})
