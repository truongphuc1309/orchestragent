import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Textarea } from '@/shared/ui/textarea'

describe('Textarea', () => {
  it('is a fixed-size text area with the field border', () => {
    render(<Textarea aria-label="Description" />)
    const area = screen.getByRole('textbox', { name: 'Description' })
    expect(area.tagName).toBe('TEXTAREA')
    expect(area).toHaveClass('resize-none', 'min-h-16', 'border-input')
  })

  it('keeps what the user types, line breaks included', async () => {
    render(<Textarea aria-label="Description" />)
    await userEvent.type(screen.getByRole('textbox'), 'one{Enter}two')
    expect(screen.getByRole('textbox')).toHaveValue('one\ntwo')
  })

  it('shows invalid and disabled states through attributes, and accepts extra classes', () => {
    render(<Textarea aria-label="Description" aria-invalid disabled className="min-h-32" />)
    const area = screen.getByRole('textbox')
    expect(area).toBeInvalid()
    expect(area).toBeDisabled()
    expect(area).toHaveClass('min-h-32')
    expect(area).not.toHaveClass('min-h-16')
  })
})
