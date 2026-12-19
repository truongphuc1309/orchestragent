import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppShell } from '@/shared/layouts/AppShell'

function renderShell(collapsed = false) {
  render(
    <MemoryRouter initialEntries={['/w/acme/issues']}>
      <AppShell
        collapsed={collapsed}
        sidebar={(close) => (
          <div>
            <Link to="/w/acme/machines">Machines</Link>
            {close !== undefined && (
              <button type="button" onClick={close}>
                Close menu
              </button>
            )}
          </div>
        )}
        topBar={(open) => (
          <button type="button" onClick={open}>
            Open menu
          </button>
        )}
      >
        <p>Page</p>
      </AppShell>
    </MemoryRouter>,
  )
}

describe('AppShell', () => {
  it('puts the sidebar beside the page, and only the page area scrolls', () => {
    renderShell()
    expect(screen.getByRole('main')).toHaveTextContent('Page')
    expect(screen.getByRole('main')).toHaveClass('overflow-y-auto', 'relative')
    expect(document.querySelector('[data-slot="app-shell"]')).toHaveClass('h-svh', 'overflow-hidden')
    expect(screen.getByRole('complementary')).toHaveClass('w-60', 'hidden', 'md:block')
  })

  it('narrows the sidebar when collapsed', () => {
    renderShell(true)
    expect(screen.getByRole('complementary')).toHaveClass('w-14')
  })

  it('opens the sidebar as a drawer and closes it on Escape', async () => {
    renderShell()
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes the drawer with its close button', async () => {
    renderShell()
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close menu' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes the drawer when a page is chosen in it', async () => {
    renderShell()
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Machines' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes the drawer on a tap outside it', async () => {
    renderShell()
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    const overlay = document.querySelector('[data-slot="sheet-overlay"]')
    if (!(overlay instanceof HTMLElement)) throw new Error('no overlay')
    await userEvent.click(overlay)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
