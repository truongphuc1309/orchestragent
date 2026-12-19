import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Tooltip } from 'radix-ui'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ComponentsPage } from '@/pages/dev/ComponentsPage'
import type { ThemeState } from '@/shared/theme/theme'

/** The theme hook is replaced: the page only reads the choice and asks to change it; ThemeProvider has its own tests. */
const theme = vi.hoisted((): { state: ThemeState } => ({ state: { theme: 'light', resolved: 'light', setTheme: () => {} } }))
vi.mock('@/shared/theme/useTheme', () => ({ useTheme: () => theme.state }))

function renderPage() {
  render(
    <Tooltip.Provider>
      <ComponentsPage />
    </Tooltip.Provider>,
  )
}

const SECTIONS = [
  'Colour tokens',
  'Lozenges',
  'Priority icons',
  'Type scale',
  'Buttons',
  'Inputs',
  'Avatars, actors, providers',
  'Issue cards (default, running agent, hover, attention)',
  'Agent activity bubbles (waiting, running, failed)',
  'Comments (person and agent)',
  'Formatted text: editor and view',
  'Overlays and feedback',
  'Dialog sizes',
]

describe('ComponentsPage', () => {
  let setTheme: ReturnType<typeof vi.fn<ThemeState['setTheme']>>

  beforeEach(() => {
    setTheme = vi.fn<ThemeState['setTheme']>()
    theme.state = { theme: 'light', resolved: 'light', setTheme }
  })

  afterEach(() => {
    document.documentElement.removeAttribute('style')
  })

  it('has a header with the logo and the sheet name', () => {
    renderPage()
    expect(screen.getByRole('banner')).toHaveTextContent('Orchestragent')
    expect(screen.getByRole('banner')).toHaveTextContent('Component sheet')
  })

  it('shows every section of the design component sheet, each named by its heading', () => {
    renderPage()
    for (const name of SECTIONS) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument()
    }
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(SECTIONS.length)
  })

  it('marks the current theme in the theme switch', () => {
    theme.state = { theme: 'system', resolved: 'dark', setTheme }
    renderPage()
    const themeSwitch = screen.getByRole('radiogroup', { name: 'Theme' })
    expect(within(themeSwitch).getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true')
    expect(within(themeSwitch).getByRole('radio', { name: 'Light' })).toHaveAttribute('aria-checked', 'false')
    expect(within(themeSwitch).getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'false')
  })

  it.each(['Light', 'Dark', 'System'])('asks for the %s theme when its button is pressed', async (label) => {
    renderPage()
    await userEvent.click(within(screen.getByRole('radiogroup', { name: 'Theme' })).getByRole('radio', { name: label }))
    expect(setTheme).toHaveBeenCalledWith(label.toLowerCase())
  })

  it('names each colour token and shows its variable when no value is set', () => {
    renderPage()
    const tokens = screen.getByRole('region', { name: 'Colour tokens' })
    expect(within(tokens).getByText('primary')).toBeInTheDocument()
    expect(within(tokens).getByText('--primary')).toBeInTheDocument()
  })

  it('shows the live value of a token and reads it again when the theme class changes', async () => {
    document.documentElement.style.setProperty('--ring', 'light-ring')
    renderPage()
    const tokens = screen.getByRole('region', { name: 'Colour tokens' })
    expect(within(tokens).getByText('light-ring')).toBeInTheDocument()
    document.documentElement.style.setProperty('--ring', 'dark-ring')
    await act(async () => {
      document.documentElement.classList.add('dark')
    })
    expect(await within(tokens).findByText('dark-ring')).toBeInTheDocument()
  })

  it('opens each dialog size from the dialog sizes section', async () => {
    renderPage()
    const section = screen.getByRole('region', { name: 'Dialog sizes' })
    const sizes: [string, string][] = [
      ['Dialog 480', 'sm:max-w-[480px]'],
      ['Agent form 640', 'sm:max-w-[640px]'],
      ['Log viewer 960', 'sm:max-w-[960px]'],
    ]
    for (const [label, width] of sizes) {
      await userEvent.click(within(section).getByRole('button', { name: label }))
      const dialog = screen.getByRole('dialog', { name: label })
      expect(dialog).toHaveClass(width)
      await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    }
  })

  it('shows a sample toast from the overlays section', async () => {
    const success = vi.spyOn(toast, 'success').mockImplementation(() => 1)
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Show a toast' }))
    expect(success).toHaveBeenCalledWith('Issue WEB-12 created')
    success.mockRestore()
  })

  it('opens the sample assignment menu with people and agents', async () => {
    renderPage()
    await userEvent.click(screen.getByRole('button', { name: 'Assign to...' }))
    const menu = screen.getByRole('menu')
    expect(within(menu).getByText('People')).toBeInTheDocument()
    expect(within(menu).getByText('Agents')).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /Unassign/ })).toHaveAttribute('data-variant', 'destructive')
  })
})
