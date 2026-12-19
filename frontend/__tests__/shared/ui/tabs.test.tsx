import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'

function Example({ onValueChange }: { onValueChange?: (value: string) => void }) {
  return (
    <Tabs defaultValue="settings" onValueChange={onValueChange}>
      <TabsList aria-label="Agent">
        <TabsTrigger value="settings">Settings</TabsTrigger>
        <TabsTrigger value="skills">Skills</TabsTrigger>
        <TabsTrigger value="logs" disabled>
          Logs
        </TabsTrigger>
      </TabsList>
      <TabsContent value="settings">Settings panel</TabsContent>
      <TabsContent value="skills">Skills panel</TabsContent>
    </Tabs>
  )
}

describe('Tabs', () => {
  it('shows the panel of the active tab, underlined in the primary colour', () => {
    render(<Example />)
    const active = screen.getByRole('tab', { name: 'Settings' })
    expect(active).toHaveAttribute('aria-selected', 'true')
    expect(active).toHaveClass('data-[state=active]:border-primary', 'data-[state=active]:text-selected-foreground')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Settings panel')
    expect(screen.getByRole('tablist', { name: 'Agent' })).toHaveClass('border-b', 'border-border')
  })

  it('switches panel on click and reports the tab', async () => {
    const onValueChange = vi.fn()
    render(<Example onValueChange={onValueChange} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Skills' }))
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Skills panel')
    expect(onValueChange).toHaveBeenCalledWith('skills')
  })

  it('does not switch to a disabled tab', async () => {
    const onValueChange = vi.fn()
    render(<Example onValueChange={onValueChange} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Logs' }))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})
