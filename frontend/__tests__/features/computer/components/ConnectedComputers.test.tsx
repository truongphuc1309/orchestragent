import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConnectedComputers } from '@/features/computer/components/ConnectedComputers'
import { DisconnectComputerDialog } from '@/features/computer/components/DisconnectComputerDialog'
import type { Machine } from '@/features/computer/schemas'
import { ApiError } from '@/shared/api/errors'
import { formatDate, formatDateTime, formatRelative } from '@/shared/lib/time'

type QueryState = { isPending: boolean; isError: boolean; data: Machine[] | undefined; error: unknown; refetch: () => void }

const state = vi.hoisted(() => {
  const holder: { query: QueryState } = {
    query: { isPending: true, isError: false, data: undefined, error: null, refetch: () => {} },
  }
  return holder
})

vi.mock('@/features/computer/hooks', () => ({ useMachines: () => state.query }))
vi.mock('@/features/computer/components/DisconnectComputerDialog', () => ({
  DisconnectComputerDialog: vi.fn(({ machine }: { machine: Machine | null }) =>
    machine ? <p>Confirm {machine.hostname}</p> : null,
  ),
}))
vi.mock('@/shared/lib/time', () => ({
  formatDate: vi.fn((iso: string) => `date(${iso})`),
  formatDateTime: vi.fn((iso: string) => `exact(${iso})`),
  formatRelative: vi.fn((iso: string) => `relative(${iso})`),
}))

const MINH: Machine = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5a70',
  machineId: '5b0c9e44-1f2a-4c3d-9e8f-0a1b2c3d4e5f',
  hostname: 'minh-workstation',
  os: 'Linux',
  cliVersion: '2.0.3',
  connectedAt: '2026-12-01T09:30:00Z',
  lastSeenAt: '2026-12-13T09:55:00Z',
}
const ANA: Machine = { ...MINH, id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5a71', hostname: 'ana-macbook', os: 'macOS' }

function loaded(data: Machine[]): QueryState {
  return { isPending: false, isError: false, data, error: null, refetch: vi.fn() }
}

beforeEach(() => {
  state.query = loaded([MINH, ANA])
  vi.mocked(DisconnectComputerDialog).mockClear()
})

describe('ConnectedComputers', () => {
  it('lists each computer with its system, CLI version, connected date and last use', () => {
    render(<ConnectedComputers />)
    const table = screen.getByRole('table', { name: 'Your connected computers' })
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Computer',
      'System',
      'CLI version',
      'Connected',
      'Last used',
      'Actions',
    ])
    const row = within(table).getByRole('row', { name: /minh-workstation/ })
    const cells = within(row).getAllByRole('cell')
    expect(within(row).getByRole('rowheader')).toHaveTextContent('minh-workstation')
    expect(cells[0]).toHaveTextContent('Linux')
    expect(cells[1]).toHaveTextContent('2.0.3')
    expect(cells[2]).toHaveTextContent('date(2026-12-01T09:30:00Z)')
    expect(cells[2]).toHaveAttribute('title', 'exact(2026-12-01T09:30:00Z)')
    expect(cells[3]).toHaveTextContent('relative(2026-12-13T09:55:00Z)')
    expect(cells[3]).toHaveAttribute('title', 'exact(2026-12-13T09:55:00Z)')
    expect(within(table).getByRole('row', { name: /ana-macbook/ })).toHaveTextContent('macOS')
    expect(formatDate).toHaveBeenCalled()
    expect(formatDateTime).toHaveBeenCalled()
    expect(formatRelative).toHaveBeenCalled()
  })

  it('scrolls the table sideways inside its own box', () => {
    render(<ConnectedComputers />)
    expect(screen.getByRole('table').parentElement).toHaveClass('relative', 'overflow-x-auto')
  })

  it('asks for confirmation before disconnecting, naming the computer', async () => {
    render(<ConnectedComputers />)
    expect(screen.queryByText('Confirm minh-workstation')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Actions for minh-workstation' }))
    const item = screen.getByRole('menuitem', { name: 'Disconnect' })
    expect(item).toHaveAttribute('data-variant', 'destructive')
    await userEvent.click(item)
    expect(screen.getByText('Confirm minh-workstation')).toBeInTheDocument()
    expect(vi.mocked(DisconnectComputerDialog).mock.lastCall?.[0].machine).toEqual(MINH)
  })

  it('clears the confirmation when the dialog closes', async () => {
    render(<ConnectedComputers />)
    await userEvent.click(screen.getByRole('button', { name: 'Actions for ana-macbook' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }))
    const onClose = vi.mocked(DisconnectComputerDialog).mock.lastCall?.[0].onClose
    if (!onClose) throw new Error('no dialog')
    act(() => onClose())
    expect(screen.queryByText('Confirm ana-macbook')).not.toBeInTheDocument()
  })

  it('says when no computer is connected', () => {
    state.query = loaded([])
    render(<ConnectedComputers />)
    expect(screen.getByText('No computer is connected yet')).toBeInTheDocument()
    expect(screen.getByText('Follow the steps below to connect one.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows placeholders while loading', () => {
    state.query = { isPending: true, isError: false, data: undefined, error: null, refetch: vi.fn() }
    render(<ConnectedComputers />)
    expect(screen.getByRole('status', { name: 'Loading your computers' })).toBeInTheDocument()
  })

  it.each([
    [new ApiError({ status: 503, code: 'auth.unavailable' }), 'Orchestragent is temporarily unavailable. Try again in a moment.'],
    [new ApiError({ status: 500 }), 'Could not load your computers.'],
  ])('offers to try again after the error %s', async (error, message) => {
    state.query = { isPending: false, isError: true, data: undefined, error, refetch: vi.fn() }
    render(<ConnectedComputers />)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.query.refetch).toHaveBeenCalledOnce()
  })
})
