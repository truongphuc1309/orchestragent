import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MachinesPage } from '@/pages/machines/MachinesPage'

vi.mock('@/features/computer', () => ({
  ConnectedComputers: () => <p>Connected list</p>,
  ConnectComputerGuide: () => <p>Guide</p>,
}))

describe('MachinesPage', () => {
  it('shows the connected machines and the guide under the title', () => {
    render(<MachinesPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Machines' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Your connected machines' })).toHaveTextContent('Connected list')
    expect(screen.getByText('Guide')).toBeInTheDocument()
  })
})
