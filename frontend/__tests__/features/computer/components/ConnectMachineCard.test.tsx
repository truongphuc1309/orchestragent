import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ConnectMachineCard } from '@/features/computer/components/ConnectMachineCard'

describe('ConnectMachineCard', () => {
  it('says no machine is online and leads to the Machines page', () => {
    render(
      <MemoryRouter>
        <ConnectMachineCard to="/w/acme/machines" />
      </MemoryRouter>,
    )
    expect(screen.getByText('No machine online')).toBeInTheDocument()
    expect(screen.getByText('Agents need a machine to run on. Connect yours in three steps.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect a machine' })).toHaveAttribute('href', '/w/acme/machines')
  })
})
