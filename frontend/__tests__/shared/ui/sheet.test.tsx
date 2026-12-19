import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Sheet, SheetClose, SheetContent, SheetTitle } from '@/shared/ui/sheet'

function Drawer() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetTitle>Menu</SheetTitle>
          <SheetClose>Close it</SheetClose>
        </SheetContent>
      </Sheet>
    </>
  )
}

describe('Sheet', () => {
  it('opens as a named dialog and closes with Escape', async () => {
    render(<Drawer />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('dialog', { name: 'Menu' })).toHaveAttribute('data-slot', 'sheet-content')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes with its close button', async () => {
    render(<Drawer />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    await userEvent.click(screen.getByRole('button', { name: 'Close it' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('slides in from the left over a scrim', async () => {
    render(<Drawer />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('dialog')).toHaveClass('left-0', 'slide-in-from-left'.replace('slide', 'data-[state=open]:slide'))
    expect(document.querySelector('[data-slot="sheet-overlay"]')).toHaveClass('bg-scrim')
  })
})
