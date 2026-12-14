import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConnectComputerGuide } from '@/features/computer/components/ConnectComputerGuide'
import { CommandLine } from '@/shared/components/CommandLine'

vi.mock('@/shared/components/CommandLine', () => ({
  CommandLine: vi.fn(({ command }: { command: string }) => <code>{command}</code>),
}))

describe('ConnectComputerGuide', () => {
  it('guides through install, orchestragent login and start, in order', () => {
    render(<ConnectComputerGuide />)
    expect(screen.getByRole('region', { name: 'Connect a computer' })).toBeInTheDocument()
    const steps = screen.getAllByRole('listitem')
    expect(steps.map((step) => step.querySelector('h3')?.textContent)).toEqual([
      'Install the program',
      'Sign in',
      'Check and start',
    ])
    expect(steps[1]).toHaveTextContent('approve the computer in the browser page that opens')
    expect(vi.mocked(CommandLine).mock.calls.map(([props]) => props.command)).toEqual([
      'orchestragent login',
      'orchestragent doctor',
      'orchestragent start',
    ])
  })

  it('never mentions tokens', () => {
    render(<ConnectComputerGuide />)
    expect(screen.getByRole('region').textContent?.toLowerCase()).not.toContain('token')
  })
})
