import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { describe, expect, it, vi } from 'vitest'
import { CommandLine } from '@/shared/components/CommandLine'

describe('CommandLine', () => {
  it('shows the command in monospace', () => {
    render(<CommandLine command="orchestragent login" />)
    expect(screen.getByText('orchestragent login')).toHaveClass('font-mono')
  })

  it('copies the command and says so', async () => {
    const user = userEvent.setup()
    render(<CommandLine command="orchestragent login" />)
    await user.click(screen.getByRole('button', { name: 'Copy orchestragent login' }))
    await expect(navigator.clipboard.readText()).resolves.toBe('orchestragent login')
    expect(screen.getByRole('button', { name: 'Copied: orchestragent login' })).toHaveAttribute('title', 'Copied')
  })

  it('says how to copy by hand when the clipboard refuses', async () => {
    const user = userEvent.setup()
    const error = vi.spyOn(toast, 'error')
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    render(<CommandLine command="orchestragent start" />)
    await user.click(screen.getByRole('button', { name: 'Copy orchestragent start' }))
    expect(error).toHaveBeenCalledWith('Could not copy. Select the command and copy it by hand.')
    expect(screen.getByRole('button', { name: 'Copy orchestragent start' })).toBeInTheDocument()
    vi.restoreAllMocks()
  })
})
