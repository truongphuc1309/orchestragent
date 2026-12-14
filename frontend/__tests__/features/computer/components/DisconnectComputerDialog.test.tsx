import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DisconnectComputerDialog } from '@/features/computer/components/DisconnectComputerDialog'
import type { Machine } from '@/features/computer/schemas'
import { ApiError } from '@/shared/api/errors'

type MutateOptions = { onSuccess?: () => void }

const state = vi.hoisted(() => {
  const holder: {
    mutate: ReturnType<typeof vi.fn>
    reset: ReturnType<typeof vi.fn>
    isPending: boolean
    isError: boolean
    error: unknown
  } = { mutate: vi.fn(), reset: vi.fn(), isPending: false, isError: false, error: null }
  return holder
})

vi.mock('@/features/computer/hooks', () => ({
  useDisconnectMachine: () => state,
}))

const MACHINE: Machine = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5a70',
  machineId: '5b0c9e44-1f2a-4c3d-9e8f-0a1b2c3d4e5f',
  hostname: 'minh-workstation',
  os: 'Linux',
  cliVersion: '2.0.3',
  connectedAt: '2026-12-01T09:30:00Z',
  lastSeenAt: '2026-12-13T09:55:00Z',
}

beforeEach(() => {
  state.mutate = vi.fn()
  state.reset = vi.fn()
  state.isPending = false
  state.isError = false
  state.error = null
})

describe('DisconnectComputerDialog', () => {
  it('is closed without a computer', () => {
    render(<DisconnectComputerDialog machine={null} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('names the computer and what disconnecting does', () => {
    render(<DisconnectComputerDialog machine={MACHINE} onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: 'Disconnect minh-workstation?' })
    expect(dialog).toHaveAccessibleDescription(
      'It stops picking up work until you run orchestragent login on it again.',
    )
    expect(screen.getByRole('button', { name: 'Disconnect' })).toHaveClass('bg-destructive')
  })

  it('disconnects on confirmation, then says so and closes', async () => {
    const success = vi.spyOn(toast, 'success')
    state.mutate = vi.fn((_id: string, options?: MutateOptions) => options?.onSuccess?.())
    const onClose = vi.fn()
    render(<DisconnectComputerDialog machine={MACHINE} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    expect(state.mutate.mock.calls[0]?.[0]).toBe(MACHINE.id)
    expect(success).toHaveBeenCalledWith('minh-workstation is disconnected.')
    expect(onClose).toHaveBeenCalledOnce()
    success.mockRestore()
  })

  it('does nothing when cancelled', async () => {
    const onClose = vi.fn()
    render(<DisconnectComputerDialog machine={MACHINE} onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(state.mutate).not.toHaveBeenCalled()
    expect(state.reset).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('shows progress while disconnecting', () => {
    state.isPending = true
    render(<DisconnectComputerDialog machine={MACHINE} onClose={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeDisabled()
  })

  it.each([
    [new ApiError({ status: 503, code: 'auth.unavailable' }), 'Orchestragent is temporarily unavailable. Try again in a moment.'],
    [new ApiError({ status: 500 }), 'Could not disconnect this computer. Try again.'],
  ])('stays open with the error %s', (error, message) => {
    state.isError = true
    state.error = error
    render(<DisconnectComputerDialog machine={MACHINE} onClose={vi.fn()} />)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeEnabled()
  })
})
