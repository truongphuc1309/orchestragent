import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceApproval } from '@/features/auth/components/DeviceApproval'
import { DeviceCodeForm } from '@/features/auth/components/DeviceCodeForm'
import { DeviceRequestView } from '@/features/auth/components/DeviceRequestView'

vi.mock('@/features/auth/components/DeviceCodeForm', () => ({
  DeviceCodeForm: vi.fn(({ initialValue }: { initialValue: string }) => <p>Form {initialValue}</p>),
}))
vi.mock('@/features/auth/components/DeviceRequestView', () => ({
  DeviceRequestView: vi.fn(({ userCode }: { userCode: string }) => <p>Request {userCode}</p>),
}))

beforeEach(() => {
  vi.mocked(DeviceCodeForm).mockClear()
  vi.mocked(DeviceRequestView).mockClear()
})

describe('DeviceApproval', () => {
  it('asks for the code when the link has none', () => {
    const onCodeChange = vi.fn()
    render(<DeviceApproval code={null} onCodeChange={onCodeChange} />)
    expect(screen.getByText('Form')).toBeInTheDocument()
    expect(vi.mocked(DeviceCodeForm).mock.calls[0]?.[0]).toEqual({ initialValue: '', onSubmit: onCodeChange })
    expect(DeviceRequestView).not.toHaveBeenCalled()
  })

  it('shows the request of a code from the link, written as the server shows it', () => {
    render(<DeviceApproval code="wdjb mjht" onCodeChange={vi.fn()} />)
    expect(screen.getByText('Request WDJB-MJHT')).toBeInTheDocument()
    expect(DeviceCodeForm).not.toHaveBeenCalled()
  })

  it('lets the request view clear the code', () => {
    const onCodeChange = vi.fn()
    render(<DeviceApproval code="WDJB-MJHT" onCodeChange={onCodeChange} />)
    vi.mocked(DeviceRequestView).mock.calls[0]?.[0].onEnterAnotherCode()
    expect(onCodeChange).toHaveBeenCalledWith(null)
  })

  it('puts a code that cannot be one back in the form', () => {
    render(<DeviceApproval code="hello" onCodeChange={vi.fn()} />)
    expect(screen.getByText('Form hello')).toBeInTheDocument()
    expect(DeviceRequestView).not.toHaveBeenCalled()
  })
})
