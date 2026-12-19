import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TopBar, type Crumb } from '@/shared/layouts/TopBar'
import { useTheme } from '@/shared/theme/useTheme'
import { TooltipProvider } from '@/shared/ui/tooltip'

const theme = vi.hoisted(() => ({ resolved: 'light', setTheme: vi.fn() }))
vi.mock('@/shared/theme/useTheme', () => ({ useTheme: vi.fn(() => ({ theme: 'system', ...theme })) }))

beforeEach(() => {
  theme.resolved = 'light'
  theme.setTheme = vi.fn()
  vi.mocked(useTheme).mockClear()
})

function renderBar(breadcrumb: Crumb[] = ['Settings', 'Members']) {
  const onOpenMenu = vi.fn()
  const onCreateIssue = vi.fn()
  render(
    <MemoryRouter>
      <TooltipProvider delayDuration={0}>
        <TopBar
          breadcrumb={breadcrumb}
          onOpenMenu={onOpenMenu}
          onCreateIssue={onCreateIssue}
          account={<button type="button">Me</button>}
        />
      </TooltipProvider>
    </MemoryRouter>,
  )
  return { onOpenMenu, onCreateIssue }
}

describe('TopBar', () => {
  it('shows where the person is, the page last', () => {
    renderBar()
    const crumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getAllByRole('listitem')
    expect(crumbs.map((c) => c.textContent)).toEqual(['Settings', 'Members'])
    expect(crumbs[1]).toHaveAttribute('aria-current', 'page')
  })

  it('opens the menu on a phone', async () => {
    const { onOpenMenu } = renderBar()
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(onOpenMenu).toHaveBeenCalledOnce()
  })

  it('leads back through the steps that have an address', () => {
    renderBar([{ label: 'All issues', to: '/w/acme/issues' }, 'WEB-12'])
    expect(screen.getByRole('link', { name: 'All issues' })).toHaveAttribute('href', '/w/acme/issues')
    expect(screen.getByText('WEB-12')).toHaveAttribute('aria-current', 'page')
  })

  it('opens the dialog for a new issue', async () => {
    const { onCreateIssue } = renderBar()
    await userEvent.click(screen.getByRole('button', { name: 'Create issue' }))
    expect(onCreateIssue).toHaveBeenCalledOnce()
  })

  it('shows the search, not usable yet, with a tooltip saying why', async () => {
    renderBar()
    const button = screen.getByRole('button', { name: /Search/ })
    expect(button).toHaveAttribute('aria-disabled', 'true')
    await userEvent.hover(button)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Search is coming soon')
  })

  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ])('switches the theme from %s to %s', async (from, to) => {
    theme.resolved = from
    renderBar()
    await userEvent.click(screen.getByRole('button', { name: 'Switch theme' }))
    expect(theme.setTheme).toHaveBeenCalledWith(to)
  })

  it('holds the account menu it is given', () => {
    renderBar()
    expect(screen.getByRole('button', { name: 'Me' })).toBeInTheDocument()
  })
})
