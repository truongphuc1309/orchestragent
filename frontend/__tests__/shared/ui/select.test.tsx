import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'

function Example({
  size,
  onValueChange,
  defaultValue,
}: {
  size?: 'sm' | 'default'
  onValueChange?: (value: string) => void
  defaultValue?: string
}) {
  return (
    <Select defaultValue={defaultValue} onValueChange={onValueChange}>
      <SelectTrigger aria-label="Priority" size={size}>
        <SelectValue placeholder="Choose a priority" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Priorities</SelectLabel>
          <SelectItem value="high">High</SelectItem>
          <SelectItem value="low">Low</SelectItem>
          <SelectSeparator />
          <SelectItem value="none" disabled>
            None
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

describe('Select', () => {
  it('has a trigger that looks like a 32 px field and shows the placeholder', () => {
    render(<Example />)
    const trigger = screen.getByRole('combobox', { name: 'Priority' })
    expect(trigger).toHaveTextContent('Choose a priority')
    expect(trigger).toHaveAttribute('data-placeholder')
    expect(trigger).toHaveAttribute('data-size', 'default')
    expect(trigger).toHaveClass('h-8', 'border-input')
  })

  it('has a 24 px compact trigger', () => {
    render(<Example size="sm" />)
    const trigger = screen.getByRole('combobox')
    expect(trigger).toHaveAttribute('data-size', 'sm')
    expect(trigger).toHaveClass('h-6')
  })

  it('opens a list on the popover surface and picks an option', async () => {
    const onValueChange = vi.fn()
    render(<Example onValueChange={onValueChange} />)
    await userEvent.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toHaveClass('bg-popover', 'relative', 'overflow-y-auto')
    expect(screen.getByText('Priorities')).toHaveClass('uppercase', 'text-2xs')
    await userEvent.click(screen.getByRole('option', { name: 'Low' }))
    expect(onValueChange).toHaveBeenCalledWith('low')
    expect(screen.getByRole('combobox')).toHaveTextContent('Low')
  })

  it('marks the chosen option with the selected colour', async () => {
    render(<Example defaultValue="high" />)
    await userEvent.click(screen.getByRole('combobox'))
    const option = screen.getByRole('option', { name: 'High' })
    expect(option).toHaveAttribute('aria-selected', 'true')
    expect(option).toHaveClass('data-[state=checked]:bg-selected')
  })

  it('does not pick a disabled option', async () => {
    const onValueChange = vi.fn()
    render(<Example onValueChange={onValueChange} />)
    await userEvent.click(screen.getByRole('combobox'))
    const none = screen.getByRole('option', { name: 'None' })
    expect(none).toHaveAttribute('data-disabled')
    await userEvent.click(none)
    expect(onValueChange).not.toHaveBeenCalled()
  })
})
