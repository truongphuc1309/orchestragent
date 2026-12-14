import { act, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceApproval } from '@/features/auth'
import { DeviceApprovalPage } from '@/pages/auth/DeviceApprovalPage'

vi.mock('@/features/auth', () => ({
  DeviceApproval: vi.fn(({ code }: { code: string | null }) => <p>Approval {code ?? 'no code'}</p>),
}))
vi.mock('@/shared/layouts/CardPage', () => ({
  CardPage: ({ width, children }: { width?: string; children: ReactNode }) => (
    <main data-width={width ?? 'sm'}>{children}</main>
  ),
}))

function Address() {
  const location = useLocation()
  return <output>{location.pathname + location.search}</output>
}

function renderAt(url: string) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <DeviceApprovalPage />
      <Address />
    </MemoryRouter>,
  )
}

function lastProps() {
  const props = vi.mocked(DeviceApproval).mock.lastCall?.[0]
  if (!props) throw new Error('DeviceApproval was not rendered')
  return props
}

beforeEach(() => {
  vi.mocked(DeviceApproval).mockClear()
})

describe('DeviceApprovalPage', () => {
  it('shows the approval in the 480 px card with the code of the link', () => {
    renderAt('/device?code=WDJB-MJHT')
    expect(screen.getByRole('main')).toHaveAttribute('data-width', 'md')
    expect(screen.getByText('Approval WDJB-MJHT')).toBeInTheDocument()
  })

  it('has no code without one in the link', () => {
    renderAt('/device')
    expect(lastProps().code).toBeNull()
  })

  it('puts a typed code in the address', () => {
    renderAt('/device')
    act(() => lastProps().onCodeChange('WDJB-MJHT'))
    expect(screen.getByRole('status')).toHaveTextContent('/device?code=WDJB-MJHT')
    expect(lastProps().code).toBe('WDJB-MJHT')
  })

  it('removes the code from the address to enter another one', () => {
    renderAt('/device?code=WDJB-MJHT')
    act(() => lastProps().onCodeChange(null))
    expect(screen.getByRole('status')).toHaveTextContent(/^\/device$/)
    expect(lastProps().code).toBeNull()
  })
})
