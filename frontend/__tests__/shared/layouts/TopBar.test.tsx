import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TopBar } from '@/shared/layouts/TopBar'
import { useTheme } from '@/shared/theme/useTheme'
import { TooltipProvider } from '@/shared/ui/tooltip'

const theme = vi.hoisted(() => ({ resolved: 'light', setTheme: vi.fn() }))
vi.mock('@/shared/theme/useTheme', () => ({ useTheme: vi.fn(() => ({ theme: 'system', ...theme })) }))

beforeEach(() => {
  theme.resolved = 'light'
  theme.setTheme = vi.fn()
  vi.mocked(useTheme).mockClear()
})

function renderBar(onOpenMenu = vi.fn()) {
  render(
    <TooltipProvider delayDuration={0}>
      <TopBar breadcrumb={['Settings', 'Members']} onOpenMenu={onOpenMenu} account={<button type="button">Me</button>} />
    </TooltipProvider>,
  )
  return onOpenMenu
}

describe('TopBar', () => {
  it('shows where the person is, the page last', () => {
    renderBar()
    const crumbs = within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getAllByRole('listitem')
    expect(crumbs.map((c) => c.textContent)).toEqual(['Settings', 'Members'])
    expect(crumbs[1]).toHaveAttribute('aria-current', 'page')
  })

  it('opens the menu on a phone', async () => {
    const onOpenMenu = renderBar()
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(onOpenMenu).toHaveBeenCalledOnce()
  })

  it.each([
    ['Search', 'Search is coming soon'],
    ['Create issue', 'Issues are coming soon'],
  ])('shows %s, not usable yet, with a tooltip saying why', async (name, tip) => {
    renderBar()
    const button = screen.getByRole('button', { name: new RegExp(name) })
    expect(button).toHaveAttribute('aria-disabled', 'true')
    await userEvent.hover(button)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(tip)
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
