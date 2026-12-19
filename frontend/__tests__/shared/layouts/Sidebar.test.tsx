import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Sidebar } from '@/shared/layouts/Sidebar'
import { TooltipProvider } from '@/shared/ui/tooltip'

function renderSidebar(props: Partial<React.ComponentProps<typeof Sidebar>> = {}) {
  render(
    <TooltipProvider>
      <Sidebar
        header={<button type="button">Switcher</button>}
        sections={[
          { items: <a href="/issues">My Issues</a> },
          { heading: 'Workspace', items: <a href="/machines">Machines</a> },
        ]}
        footer={<p>Connect a machine</p>}
        {...props}
      />
    </TooltipProvider>,
  )
}

describe('Sidebar', () => {
  it('holds the header, the entries in their sections and the footer', () => {
    renderSidebar()
    expect(screen.getByRole('button', { name: 'Switcher' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['My Issues', 'Machines'])
    expect(nav).toHaveTextContent('Workspace')
    expect(screen.getByText('Connect a machine')).toBeInTheDocument()
  })

  it('scrolls on its own', () => {
    renderSidebar()
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveClass('overflow-y-auto', 'relative')
  })

  it('offers to collapse, and to expand when collapsed', async () => {
    const onToggle = vi.fn()
    renderSidebar({ onToggleCollapsed: onToggle })
    await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(onToggle).toHaveBeenCalledOnce()
  })

  it('collapsed: no headings, no footer, and "Expand sidebar"', () => {
    renderSidebar({ collapsed: true, onToggleCollapsed: vi.fn() })
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument()
    expect(screen.queryByText('Workspace')).not.toBeInTheDocument()
    expect(screen.getByRole('separator')).toBeInTheDocument()
    expect(screen.queryByText('Connect a machine')).not.toBeInTheDocument()
  })

  it('as a drawer, has a close button instead', async () => {
    const onClose = vi.fn()
    renderSidebar({ onClose })
    expect(screen.queryByRole('button', { name: 'Collapse sidebar' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close menu' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
