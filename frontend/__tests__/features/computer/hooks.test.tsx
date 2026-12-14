import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { disconnectMachine, fetchMachines } from '@/features/computer/api'
import { machinesQueryKey, useDisconnectMachine, useMachines } from '@/features/computer/hooks'
import type { Machine } from '@/features/computer/schemas'
import { ApiError } from '@/shared/api/errors'
import { createTestQueryClient, withQueryClient } from '../../support/query'

vi.mock('@/features/computer/api', () => ({ fetchMachines: vi.fn(), disconnectMachine: vi.fn() }))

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
  vi.mocked(fetchMachines).mockReset()
  vi.mocked(disconnectMachine).mockReset()
})

describe('useMachines', () => {
  it('reads the computers under the key ["me", "machines"]', async () => {
    vi.mocked(fetchMachines).mockResolvedValue([MACHINE])
    const client = createTestQueryClient()
    const { result } = renderHook(() => useMachines(), { wrapper: withQueryClient(client) })
    await waitFor(() => expect(result.current.data).toEqual([MACHINE]))
    expect(machinesQueryKey).toEqual(['me', 'machines'])
    expect(client.getQueryData(['me', 'machines'])).toEqual([MACHINE])
  })
})

describe('useDisconnectMachine', () => {
  it('disconnects the computer and reloads the list', async () => {
    vi.mocked(disconnectMachine).mockResolvedValue(undefined)
    vi.mocked(fetchMachines).mockResolvedValueOnce([MACHINE]).mockResolvedValueOnce([])
    const client = createTestQueryClient()
    const wrapper = withQueryClient(client)
    const list = renderHook(() => useMachines(), { wrapper })
    await waitFor(() => expect(list.result.current.data).toEqual([MACHINE]))
    const { result } = renderHook(() => useDisconnectMachine(), { wrapper })
    act(() => result.current.mutate(MACHINE.id))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(vi.mocked(disconnectMachine).mock.calls[0]?.[0]).toBe(MACHINE.id)
    await waitFor(() => expect(list.result.current.data).toEqual([]))
  })

  it('reloads the list after a failure too, since the computer may be gone', async () => {
    vi.mocked(disconnectMachine).mockRejectedValue(new ApiError({ status: 500 }))
    const client = createTestQueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useDisconnectMachine(), { wrapper: withQueryClient(client) })
    act(() => result.current.mutate(MACHINE.id))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['me', 'machines'] })
  })
})
