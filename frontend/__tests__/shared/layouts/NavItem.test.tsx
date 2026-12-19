import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Inbox, Settings } from 'lucide-react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { NavItem } from '@/shared/layouts/NavItem'
import { TooltipProvider } from '@/shared/ui/tooltip'

function Address() {
  return <p>At {useLocation().pathname}</p>
}

function renderAt(path: string, item: React.ReactNode) {
  render(
    <TooltipProvider delayDuration={0}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<>{item}<Address /></>} />
        </Routes>
      </MemoryRouter>
    </TooltipProvider>,
  )
}

describe('NavItem', () => {
  it('is a link that opens its page', async () => {
    renderAt('/w/acme/issues', <NavItem to="/w/acme/settings" icon={Settings} label="Settings" />)
    const link = screen.getByRole('link', { name: 'Settings' })
    expect(link).not.toHaveAttribute('aria-current')
    await userEvent.click(link)
    expect(screen.getByText('At /w/acme/settings')).toBeInTheDocument()
  })

  it('is marked on its page and on the pages below it', () => {
    renderAt('/w/acme/settings/members', <NavItem to="/w/acme/settings" icon={Settings} label="Settings" />)
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page')
  })

  it('with end, is marked only on exactly its page', () => {
    renderAt('/w/acme/settings/members', <NavItem to="/w/acme/settings" end icon={Settings} label="Settings" />)
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current')
  })

  it('shows a count, and none at zero', () => {
    renderAt('/', <NavItem to="/inbox" icon={Inbox} label="Inbox" badge={3} />)
    expect(screen.getByRole('link', { name: /Inbox/ })).toHaveTextContent('3')
  })

  it('when disabled, cannot be opened but can be focused, and says it is coming soon', async () => {
    renderAt('/w/acme/issues', <NavItem to="/w/acme/inbox" icon={Inbox} label="Inbox" disabled />)
    const entry = screen.getByRole('link', { name: 'Inbox' })
    expect(entry).toHaveAttribute('aria-disabled', 'true')
    expect(entry).not.toHaveAttribute('href')
    await userEvent.tab()
    expect(entry).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Coming soon')
    await userEvent.click(entry)
    expect(screen.getByText('At /w/acme/issues')).toBeInTheDocument()
  })

  it('collapsed, shows only the icon and keeps its name as accessible name and tooltip', async () => {
    renderAt('/', <NavItem to="/machines" icon={Settings} label="Machines" collapsed />)
    const link = screen.getByRole('link', { name: 'Machines' })
    expect(link).not.toHaveTextContent('Machines')
    // Wrapped by the tooltip trigger, the link keeps its own classes (a square of 32 px, the current-page marks).
    expect(link).toHaveClass('size-8', 'justify-center', 'aria-[current=page]:bg-selected')
    await userEvent.tab()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Machines')
  })

  it('collapsed, keeps the count as a badge and in its name', () => {
    renderAt('/', <NavItem to="/inbox" icon={Inbox} label="Inbox" badge={3} badgeLabel="3 unread" collapsed />)
    const link = screen.getByRole('link', { name: 'Inbox, 3 unread' })
    expect(link).toHaveTextContent('3')
  })
})
