import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'

function Example() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>Priority</TooltipTrigger>
        <TooltipContent>Priority: High</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

describe('Tooltip', () => {
  it('shows nothing until the trigger gets focus', () => {
    render(<Example />)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('shows the label on the tooltip surface when the trigger gets keyboard focus', async () => {
    render(<Example />)
    await userEvent.tab()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Priority: High')
    const surface = document.querySelector('[data-slot="tooltip-content"]')
    expect(surface).toHaveClass('bg-tooltip', 'text-tooltip-foreground', 'text-xs')
  })

  it('hides the label with Escape', async () => {
    render(<Example />)
    await userEvent.tab()
    await screen.findByRole('tooltip')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
