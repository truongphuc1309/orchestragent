import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RadioCard, RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'

describe('RadioGroup and RadioGroupItem', () => {
  it('selects one option at a time and reports it', async () => {
    const onValueChange = vi.fn()
    render(
      <RadioGroup aria-label="View" defaultValue="board" onValueChange={onValueChange}>
        <RadioGroupItem value="board" aria-label="Board" />
        <RadioGroupItem value="list" aria-label="List" />
      </RadioGroup>,
    )
    expect(screen.getByRole('radiogroup', { name: 'View' })).toHaveClass('grid', 'gap-2')
    expect(screen.getByRole('radio', { name: 'Board' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'List' }))
    expect(screen.getByRole('radio', { name: 'List' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Board' })).not.toBeChecked()
    expect(onValueChange).toHaveBeenCalledWith('list')
  })

  it('draws a checked item with the thick primary ring', () => {
    render(
      <RadioGroup defaultValue="board">
        <RadioGroupItem value="board" aria-label="Board" />
      </RadioGroup>,
    )
    const item = screen.getByRole('radio')
    expect(item).toHaveAttribute('data-state', 'checked')
    expect(item).toHaveClass('rounded-full', 'data-[state=checked]:border-primary')
  })
})

describe('RadioCard', () => {
  function Cards({ onValueChange }: { onValueChange?: (value: string) => void }) {
    return (
      <RadioGroup aria-label="Permission" onValueChange={onValueChange}>
        <RadioCard value="read_only" title="Read only" description="Reads files, changes nothing." />
        <RadioCard value="full_access" title="Full access" description="Not allowed on this computer." disabled />
      </RadioGroup>
    )
  }

  it('is a radio named by its title, with its description inside', () => {
    render(<Cards />)
    const radio = screen.getByRole('radio', { name: /Read only/ })
    expect(radio.closest('label')).toHaveTextContent('Reads files, changes nothing.')
  })

  it('is selected by a click anywhere on the card', async () => {
    const onValueChange = vi.fn()
    render(<Cards onValueChange={onValueChange} />)
    await userEvent.click(screen.getByText('Reads files, changes nothing.'))
    expect(onValueChange).toHaveBeenCalledWith('read_only')
    expect(screen.getByRole('radio', { name: /Read only/ })).toBeChecked()
  })

  it('cannot be selected when disabled', async () => {
    const onValueChange = vi.fn()
    render(<Cards onValueChange={onValueChange} />)
    await userEvent.click(screen.getByText('Full access'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('radio', { name: /Full access/ })).toBeDisabled()
  })

  it('shows extra content under the description and accepts extra classes', () => {
    render(
      <RadioGroup>
        <RadioCard value="x" title="Custom" className="flex-none">
          <span>More</span>
        </RadioCard>
      </RadioGroup>,
    )
    const card = screen.getByText('More').closest('label')
    expect(card).toHaveClass('flex-none', 'rounded-md', 'has-data-[state=checked]:bg-selected')
  })
})
