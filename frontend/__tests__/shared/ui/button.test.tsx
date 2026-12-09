import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button, buttonVariants } from '@/shared/ui/button'

describe('Button', () => {
  it('is the 32 px default variant unless told otherwise', () => {
    render(<Button>Default</Button>)
    const button = screen.getByRole('button', { name: 'Default' })
    expect(button).toHaveClass('h-8', 'px-3', 'bg-secondary')
    expect(button).toHaveAttribute('data-slot', 'button')
    expect(button).not.toHaveAttribute('aria-busy')
  })

  it.each([
    ['primary', 'bg-primary'],
    ['default', 'bg-secondary'],
    ['subtle', 'bg-transparent'],
    ['danger', 'bg-destructive'],
    ['link', 'text-primary'],
  ] as const)('paints the %s variant with %s', (variant, colour) => {
    render(<Button variant={variant}>Label</Button>)
    expect(screen.getByRole('button')).toHaveClass(colour)
  })

  it.each([
    ['default', 'h-8'],
    ['sm', 'h-6'],
    ['icon', 'size-8'],
    ['icon-sm', 'size-6'],
  ] as const)('sizes %s as %s', (size, className) => {
    render(<Button size={size}>Label</Button>)
    expect(screen.getByRole('button')).toHaveClass(className)
  })

  it('calls onClick when pressed', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Save</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('cannot be pressed when disabled', async () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    )
    await userEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button')).toBeDisabled()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('while loading shows a spinner, is busy and cannot be pressed', async () => {
    const onClick = vi.fn()
    render(
      <Button variant="primary" loading onClick={onClick}>
        Saving
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Saving' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    const spinner = button.querySelector('svg')
    expect(spinner).toHaveClass('animate-spin', 'motion-reduce:animate-none')
    expect(spinner).toHaveAttribute('aria-hidden', 'true')
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('renders its child element with asChild (a link that looks like a button)', () => {
    render(
      <Button asChild variant="primary">
        <a href="/issues">Issues</a>
      </Button>,
    )
    const link = screen.getByRole('link', { name: 'Issues' })
    expect(link).toHaveClass('bg-primary')
    expect(link).not.toHaveAttribute('disabled')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('lets extra classes win', () => {
    render(<Button className="px-6">Wide</Button>)
    expect(screen.getByRole('button')).toHaveClass('px-6')
    expect(screen.getByRole('button')).not.toHaveClass('px-3')
  })
})

describe('buttonVariants', () => {
  it('gives the classes of a variant, for elements that only look like a button', () => {
    expect(buttonVariants({ variant: 'primary', size: 'sm' })).toContain('bg-primary')
    expect(buttonVariants({ variant: 'primary', size: 'sm' })).toContain('h-6')
  })
})
