import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  approveDeviceRequest,
  denyDeviceRequest,
  fetchDeviceRequest,
  fetchMe,
  signOut,
} from '@/features/auth/api'
import {
  deviceRequestQueryKey,
  meQueryKey,
  useApproveDeviceRequest,
  useDenyDeviceRequest,
  useDeviceRequest,
  useMe,
  useSignOut,
} from '@/features/auth/hooks'
import type { DeviceRequest } from '@/features/auth/schemas'
import { ApiError } from '@/shared/api/errors'
import { goTo } from '@/shared/api/location'
import { createTestQueryClient, withQueryClient } from '../../support/query'
import { SAMPLE_ME } from '../../support/samples'

vi.mock('@/features/auth/api', () => ({
  fetchMe: vi.fn(),
  signOut: vi.fn(),
  fetchDeviceRequest: vi.fn(),
  approveDeviceRequest: vi.fn(),
  denyDeviceRequest: vi.fn(),
}))
vi.mock('@/shared/api/location', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/location')>()),
  goTo: vi.fn(),
}))

const REQUEST: DeviceRequest = {
  userCode: 'WDJB-MJHT',
  hostname: 'minh-workstation',
  os: 'Linux',
  cliVersion: '2.0.3',
  ipAddress: '203.0.113.7',
  state: 'pending',
  expiresAt: '2026-12-13T10:10:00Z',
}

beforeEach(() => {
  vi.mocked(fetchMe).mockReset()
  vi.mocked(signOut).mockReset()
  vi.mocked(fetchDeviceRequest).mockReset()
  vi.mocked(approveDeviceRequest).mockReset()
  vi.mocked(denyDeviceRequest).mockReset()
  vi.mocked(goTo).mockReset()
})

function setup() {
  const client = createTestQueryClient()
  return { client, wrapper: withQueryClient(client) }
}

describe('useMe', () => {
  it('reads the session under the key ["me"]', async () => {
    vi.mocked(fetchMe).mockResolvedValue(SAMPLE_ME)
    const { client, wrapper } = setup()
    const { result } = renderHook(() => useMe(), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual(SAMPLE_ME))
    expect(meQueryKey).toEqual(['me'])
    expect(client.getQueryData(['me'])).toEqual(SAMPLE_ME)
  })
})

describe('useSignOut', () => {
  it('signs out, then loads the sign-in page saying so', async () => {
    vi.mocked(signOut).mockResolvedValue(undefined)
    const { wrapper } = setup()
    const { result } = renderHook(() => useSignOut(), { wrapper })
    act(() => result.current.mutate())
    await waitFor(() => expect(goTo).toHaveBeenCalledWith('/sign-in?notice=signed_out'))
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('stays on the page when signing out failed', async () => {
    vi.mocked(signOut).mockRejectedValue(new ApiError({ status: 503 }))
    const { wrapper } = setup()
    const { result } = renderHook(() => useSignOut(), { wrapper })
    act(() => result.current.mutate())
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(goTo).not.toHaveBeenCalled()
  })
})

describe('useDeviceRequest', () => {
  it('reads the request of a code and never refetches it on its own', async () => {
    vi.mocked(fetchDeviceRequest).mockResolvedValue(REQUEST)
    const { client, wrapper } = setup()
    const { result } = renderHook(() => useDeviceRequest('WDJB-MJHT'), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual(REQUEST))
    expect(fetchDeviceRequest).toHaveBeenCalledWith('WDJB-MJHT')
    const query = client.getQueryCache().find({ queryKey: deviceRequestQueryKey('WDJB-MJHT') })
    expect(query?.isStale()).toBe(false)
    expect(deviceRequestQueryKey('WDJB-MJHT')).toEqual(['me', 'device-requests', 'WDJB-MJHT'])
  })

  it('does not approve or deny anything by reading', async () => {
    vi.mocked(fetchDeviceRequest).mockResolvedValue(REQUEST)
    const { wrapper } = setup()
    const { result } = renderHook(() => useDeviceRequest('WDJB-MJHT'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(approveDeviceRequest).not.toHaveBeenCalled()
    expect(denyDeviceRequest).not.toHaveBeenCalled()
  })
})

describe('answering a request', () => {
  it.each([
    ['approve', useApproveDeviceRequest, approveDeviceRequest, 'approved'],
    ['deny', useDenyDeviceRequest, denyDeviceRequest, 'denied'],
  ] as const)('%s sends the code and marks the cached request', async (_name, useAnswer, send, state) => {
    vi.mocked(send).mockResolvedValue(undefined)
    const { client, wrapper } = setup()
    client.setQueryData(deviceRequestQueryKey('WDJB-MJHT'), REQUEST)
    const { result } = renderHook(() => useAnswer('WDJB-MJHT'), { wrapper })
    act(() => result.current.mutate())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(send).toHaveBeenCalledWith('WDJB-MJHT')
    expect(client.getQueryData(deviceRequestQueryKey('WDJB-MJHT'))).toEqual({ ...REQUEST, state })
  })

  it('leaves the cache alone when the request was never loaded', async () => {
    vi.mocked(approveDeviceRequest).mockResolvedValue(undefined)
    const { client, wrapper } = setup()
    const { result } = renderHook(() => useApproveDeviceRequest('WDJB-MJHT'), { wrapper })
    act(() => result.current.mutate())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(client.getQueryData(deviceRequestQueryKey('WDJB-MJHT'))).toBeUndefined()
  })

  it('keeps the request pending when the answer failed', async () => {
    vi.mocked(approveDeviceRequest).mockRejectedValue(new ApiError({ status: 409, code: 'device.not_pending' }))
    const { client, wrapper } = setup()
    client.setQueryData(deviceRequestQueryKey('WDJB-MJHT'), REQUEST)
    const { result } = renderHook(() => useApproveDeviceRequest('WDJB-MJHT'), { wrapper })
    act(() => result.current.mutate())
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(client.getQueryData(deviceRequestQueryKey('WDJB-MJHT'))).toEqual(REQUEST)
  })
})
