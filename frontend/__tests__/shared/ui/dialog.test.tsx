import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog'

function Example({ size, showCloseButton }: { size?: 'default' | 'md' | 'lg'; showCloseButton?: boolean }) {
  return (
    <Dialog>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent size={size} showCloseButton={showCloseButton}>
        <DialogHeader>
          <DialogTitle>Create agent</DialogTitle>
          <DialogDescription>Agents run on your computer.</DialogDescription>
        </DialogHeader>
        <DialogBody>Body</DialogBody>
        <DialogFooter>
          <DialogClose>Cancel</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

async function open(element = <Example />) {
  render(element)
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
  return screen.getByRole('dialog', { name: 'Create agent' })
}

describe('Dialog', () => {
  it('opens from its trigger, named by its title and described by its description', async () => {
    const dialog = await open()
    expect(dialog).toHaveAccessibleDescription('Agents run on your computer.')
    expect(within(dialog).getByText('Create agent')).toHaveClass('text-xl', 'font-semibold')
  })

  it('puts a scrim behind the dialog', async () => {
    await open()
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toHaveClass('fixed', 'inset-0', 'bg-scrim')
  })

  it.each([
    [undefined, 'sm:max-w-[480px]'],
    ['md', 'sm:max-w-[640px]'],
    ['lg', 'sm:max-w-[960px]'],
  ] as const)('is %s wide as %s', async (size, width) => {
    const dialog = await open(<Example size={size} />)
    expect(dialog).toHaveClass(width, 'bg-popover', 'shadow-overlay')
  })

  it('closes with its close button', async () => {
    const dialog = await open()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes with Escape and with a DialogClose', async () => {
    await open()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('can leave out the close button', async () => {
    const dialog = await open(<Example showCloseButton={false} />)
    expect(within(dialog).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  })

  it('has a header, a scrolling body that holds its absolute children, and a footer', async () => {
    const dialog = await open()
    expect(dialog.querySelector('[data-slot="dialog-header"]')).toHaveClass('px-6')
    expect(within(dialog).getByText('Body')).toHaveClass('relative', 'overflow-y-auto', 'min-h-0', 'flex-1')
    expect(dialog.querySelector('[data-slot="dialog-footer"]')).toHaveClass('justify-end')
  })

  it('without a trigger, gives the focus back to the button that opened it, also when removed at once', async () => {
    function ByState() {
      const [shown, setShown] = useState(false)
      return (
        <>
          <button onClick={() => setShown(true)}>Edit</button>
          {shown && (
            <Dialog open onOpenChange={setShown}>
              <DialogContent aria-describedby={undefined}>
                <DialogTitle>Edit</DialogTitle>
              </DialogContent>
            </Dialog>
          )}
        </>
      )
    }
    render(<ByState />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus())
  })
})
