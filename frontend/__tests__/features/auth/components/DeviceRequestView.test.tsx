import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceRequestView } from '@/features/auth/components/DeviceRequestView'
import { useApproveDeviceRequest, useDenyDeviceRequest, useDeviceRequest } from '@/features/auth/hooks'
import type { DeviceRequest } from '@/features/auth/schemas'
import { ApiError } from '@/shared/api/errors'

type QueryState = {
  isPending: boolean
  isError: boolean
  data: DeviceRequest | undefined
  error: unknown
  refetch: () => void
}
type MutationState = { mutate: () => void; isPending: boolean; error: unknown }

const state = vi.hoisted(() => {
  const empty = { mutate: () => {}, isPending: false, error: null }
  const holder: { query: QueryState; approve: MutationState; deny: MutationState } = {
    query: { isPending: true, isError: false, data: undefined, error: null, refetch: () => {} },
    approve: empty,
    deny: empty,
  }
  return holder
})

vi.mock('@/features/auth/hooks', () => ({
  useDeviceRequest: vi.fn(() => state.query),
  useApproveDeviceRequest: vi.fn(() => state.approve),
  useDenyDeviceRequest: vi.fn(() => state.deny),
}))

const PENDING: DeviceRequest = {
  userCode: 'WDJB-MJHT',
  hostname: 'minh-workstation',
  os: 'Linux',
  cliVersion: '2.0.3',
  ipAddress: '203.0.113.7',
  state: 'pending',
  expiresAt: '2026-12-13T10:10:00Z',
}

function loaded(data: DeviceRequest): QueryState {
  return { isPending: false, isError: false, data, error: null, refetch: vi.fn() }
}

function failed(error: unknown): QueryState {
  return { isPending: false, isError: true, data: undefined, error, refetch: vi.fn() }
}

function idle(): MutationState {
  return { mutate: vi.fn(), isPending: false, error: null }
}

beforeEach(() => {
  state.query = loaded(PENDING)
  state.approve = idle()
  state.deny = idle()
  vi.mocked(useDeviceRequest).mockClear()
  vi.mocked(useApproveDeviceRequest).mockClear()
  vi.mocked(useDenyDeviceRequest).mockClear()
})

function renderView(onEnterAnotherCode = vi.fn()) {
  render(<DeviceRequestView userCode="WDJB-MJHT" onEnterAnotherCode={onEnterAnotherCode} />)
  return onEnterAnotherCode
}

describe('DeviceRequestView', () => {
  it('reads the request of its code', () => {
    renderView()
    expect(useDeviceRequest).toHaveBeenCalledWith('WDJB-MJHT')
    expect(useApproveDeviceRequest).toHaveBeenCalledWith('WDJB-MJHT')
    expect(useDenyDeviceRequest).toHaveBeenCalledWith('WDJB-MJHT')
  })

  it('says it is looking the code up', () => {
    state.query = { isPending: true, isError: false, data: undefined, error: null, refetch: vi.fn() }
    renderView()
    expect(screen.getByRole('status')).toHaveTextContent('Looking up the code...')
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  describe('a pending request', () => {
    it('shows the computer, the code to compare and the warning', () => {
      renderView()
      expect(screen.getByRole('heading', { level: 1, name: 'Connect a computer to your account?' })).toBeInTheDocument()
      const rows: [string, string][] = [
        ['Computer', 'minh-workstation'],
        ['System', 'Linux'],
        ['CLI version', '2.0.3'],
        ['Network address', '203.0.113.7'],
      ]
      for (const [term, value] of rows) {
        const dt = screen.getByText(term)
        expect(dt.tagName).toBe('DT')
        expect(dt.nextElementSibling).toHaveTextContent(value)
      }
      expect(screen.getByText('Code in your terminal')).toBeInTheDocument()
      expect(screen.getByText('WDJB-MJHT')).toHaveClass('font-mono', 'text-2xl')
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Only approve if you ran orchestragent login yourself just now. This computer will be able to run agents as you.',
      )
    })

    it('approves or denies NOTHING when the page opens', () => {
      renderView()
      expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
      expect(state.approve.mutate).not.toHaveBeenCalled()
      expect(state.deny.mutate).not.toHaveBeenCalled()
    })

    it('approves only when the person presses Approve', async () => {
      renderView()
      await userEvent.click(screen.getByRole('button', { name: 'Approve' }))
      expect(state.approve.mutate).toHaveBeenCalledOnce()
      expect(state.deny.mutate).not.toHaveBeenCalled()
    })

    it('denies when the person presses Deny', async () => {
      renderView()
      await userEvent.click(screen.getByRole('button', { name: 'Deny' }))
      expect(state.deny.mutate).toHaveBeenCalledOnce()
      expect(state.approve.mutate).not.toHaveBeenCalled()
    })

    it('uses 40 px buttons, Approve as the primary one', () => {
      renderView()
      expect(screen.getByRole('button', { name: 'Approve' })).toHaveClass('h-10', 'bg-primary')
      expect(screen.getByRole('button', { name: 'Deny' })).toHaveClass('h-10', 'bg-secondary')
    })

    it('blocks both buttons while an answer is on its way', () => {
      state.approve = { ...idle(), isPending: true }
      renderView()
      expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Approve' })).toHaveAttribute('aria-busy', 'true')
      expect(screen.getByRole('button', { name: 'Deny' })).toBeDisabled()
    })

    it('keeps the buttons and says so when the server is unavailable', () => {
      state.approve = { ...idle(), error: new ApiError({ status: 503, code: 'auth.unavailable' }) }
      renderView()
      expect(screen.getByText('Orchestragent is temporarily unavailable. Try again in a moment.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled()
    })

    it('says the answer failed on another error', () => {
      state.deny = { ...idle(), error: new ApiError({ status: 500 }) }
      renderView()
      expect(screen.getByText('Could not send your answer. Try again.')).toBeInTheDocument()
    })
  })

  it('says the computer is connected once approved, with no credential on the page', () => {
    state.query = loaded({ ...PENDING, state: 'approved' })
    renderView()
    expect(screen.getByRole('heading', { level: 1, name: 'Computer connected' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'minh-workstation is connected. You can close this tab and go back to your terminal.',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says nothing was connected once denied', () => {
    state.query = loaded({ ...PENDING, state: 'denied' })
    renderView()
    expect(screen.getByRole('heading', { level: 1, name: 'Request denied' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Request denied. Nothing was connected.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it.each([
    ['opening an unknown or expired code', () => (state.query = failed(new ApiError({ status: 404, code: 'device.not_found' })))],
    [
      'approving after it expired',
      () => (state.approve = { ...idle(), error: new ApiError({ status: 404, code: 'device.not_found' }) }),
    ],
    [
      'denying after it expired',
      () => (state.deny = { ...idle(), error: new ApiError({ status: 404, code: 'device.not_found' }) }),
    ],
  ])('says the code expired when %s, and offers another code', async (_name, arrange) => {
    arrange()
    const onEnterAnotherCode = renderView()
    expect(screen.getByRole('heading', { level: 1, name: 'No pending request for this code' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('This code expired. Run orchestragent login again.')
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Enter another code' }))
    expect(onEnterAnotherCode).toHaveBeenCalledOnce()
  })

  it('says the request was already answered (409)', () => {
    state.approve = { ...idle(), error: new ApiError({ status: 409, code: 'device.not_pending' }) }
    renderView()
    expect(screen.getByRole('heading', { level: 1, name: 'Request already answered' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('This request was already approved or denied. Nothing changed.')
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it.each([
    [720, 'Too many wrong codes. Try again in 12 minutes.'],
    [30, 'Too many wrong codes. Try again in 1 minute.'],
    [null, 'Too many wrong codes. Try again later.'],
  ])('refuses more codes after too many wrong ones (Retry-After %s)', (retryAfterSeconds, message) => {
    state.query = failed(new ApiError({ status: 429, code: 'rate_limited', retryAfterSeconds }))
    renderView()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('offers to try again when the server is unavailable', async () => {
    state.query = failed(new ApiError({ status: 503, code: 'auth.unavailable' }))
    renderView()
    expect(screen.getByRole('alert')).toHaveTextContent('Orchestragent is temporarily unavailable. Try again in a moment.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.query.refetch).toHaveBeenCalledOnce()
  })

  it('says the request could not be loaded on another error', () => {
    state.query = failed(new Error('wrong shape'))
    renderView()
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load this request.')
  })
})
