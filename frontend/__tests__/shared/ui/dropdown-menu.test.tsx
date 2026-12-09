import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'

async function openMenu(content: React.ReactNode) {
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>{content}</DropdownMenuContent>
    </DropdownMenu>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Actions' }))
  return screen.getByRole('menu')
}

describe('DropdownMenu', () => {
  it('opens a menu on the popover surface from its trigger', async () => {
    const menu = await openMenu(<DropdownMenuItem>Edit</DropdownMenuItem>)
    expect(menu).toHaveClass('bg-popover', 'shadow-overlay', 'relative', 'overflow-y-auto')
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute('data-variant', 'default')
  })

  it('runs an item and closes', async () => {
    const onSelect = vi.fn()
    await openMenu(<DropdownMenuItem onSelect={onSelect}>Edit</DropdownMenuItem>)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))
    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('paints a destructive item in the destructive colour', async () => {
    await openMenu(<DropdownMenuItem variant="destructive">Unassign</DropdownMenuItem>)
    const item = screen.getByRole('menuitem', { name: 'Unassign' })
    expect(item).toHaveAttribute('data-variant', 'destructive')
    expect(item).toHaveClass('data-[variant=destructive]:text-destructive')
  })

  it('does not run a disabled item', async () => {
    const onSelect = vi.fn()
    await openMenu(
      <DropdownMenuItem disabled onSelect={onSelect}>
        Pi Builder
      </DropdownMenuItem>,
    )
    const item = screen.getByRole('menuitem', { name: 'Pi Builder' })
    expect(item).toHaveAttribute('data-disabled')
    await userEvent.click(item)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('shows small uppercase group labels, separators and shortcuts', async () => {
    await openMenu(
      <DropdownMenuGroup>
        <DropdownMenuLabel>People</DropdownMenuLabel>
        <DropdownMenuItem>
          Ana Silva<DropdownMenuShortcut>A</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
      </DropdownMenuGroup>,
    )
    expect(screen.getByText('People')).toHaveClass('uppercase', 'text-2xs', 'text-muted-foreground')
    expect(screen.getByRole('separator')).toHaveClass('h-px', 'bg-border')
    expect(screen.getByText('A')).toHaveClass('ml-auto', 'text-muted-foreground')
  })

  it('toggles a checkbox item', async () => {
    const onCheckedChange = vi.fn()
    await openMenu(
      <DropdownMenuCheckboxItem checked={false} onCheckedChange={onCheckedChange}>
        Show closed
      </DropdownMenuCheckboxItem>,
    )
    const item = screen.getByRole('menuitemcheckbox', { name: 'Show closed' })
    expect(item).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(item)
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it('marks the chosen radio item with the selected colour', async () => {
    const onValueChange = vi.fn()
    await openMenu(
      <DropdownMenuRadioGroup value="board" onValueChange={onValueChange}>
        <DropdownMenuRadioItem value="board">Board</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="list">List</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>,
    )
    const board = screen.getByRole('menuitemradio', { name: 'Board' })
    expect(board).toHaveAttribute('aria-checked', 'true')
    expect(board).toHaveClass('data-[state=checked]:bg-selected')
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'List' }))
    expect(onValueChange).toHaveBeenCalledWith('list')
  })
})
