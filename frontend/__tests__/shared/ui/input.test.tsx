import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fieldVariants, Input } from '@/shared/ui/input'

describe('Input', () => {
  it('is a 32 px text field by default', () => {
    render(<Input aria-label="Name" />)
    const input = screen.getByRole('textbox', { name: 'Name' })
    expect(input).toHaveAttribute('type', 'text')
    expect(input).toHaveClass('h-8', 'border-input', 'bg-background')
  })

  it.each([
    ['sm', 'h-6'],
    ['lg', 'h-10'],
  ] as const)('is %s sized as %s', (fieldSize, height) => {
    render(<Input aria-label="Name" fieldSize={fieldSize} />)
    expect(screen.getByRole('textbox')).toHaveClass(height)
  })

  it('keeps another type', () => {
    render(<Input aria-label="Email" type="email" />)
    expect(screen.getByRole('textbox')).toHaveAttribute('type', 'email')
  })

  it('reports what the user types', async () => {
    const onChange = vi.fn()
    render(<Input aria-label="Name" onChange={onChange} />)
    await userEvent.type(screen.getByRole('textbox'), 'Ana')
    expect(screen.getByRole('textbox')).toHaveValue('Ana')
    expect(onChange).toHaveBeenCalledTimes(3)
  })

  it('shows invalid and disabled states through attributes', () => {
    render(<Input aria-label="Name" aria-invalid disabled />)
    const input = screen.getByRole('textbox')
    expect(input).toBeInvalid()
    expect(input).toBeDisabled()
    expect(input).toHaveClass('aria-invalid:border-destructive', 'disabled:bg-secondary')
  })

  it('lets extra classes win', () => {
    render(<Input aria-label="Name" className="px-4" />)
    expect(screen.getByRole('textbox')).toHaveClass('px-4')
    expect(screen.getByRole('textbox')).not.toHaveClass('px-2')
  })
})

describe('fieldVariants', () => {
  it('gives the field look for other controls, such as select triggers', () => {
    expect(fieldVariants()).toContain('h-8')
    expect(fieldVariants({ fieldSize: 'sm' })).toContain('h-6')
  })
})
