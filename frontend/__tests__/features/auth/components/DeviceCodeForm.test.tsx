import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DeviceCodeForm } from '@/features/auth/components/DeviceCodeForm'

const INVALID = 'Enter the 8 letters shown in your terminal, for example WDJB-MJHT.'

function field() {
  return screen.getByLabelText('Enter the code shown in your terminal')
}

describe('DeviceCodeForm', () => {
  it('asks for the code in a 40 px monospace field', () => {
    render(<DeviceCodeForm onSubmit={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Connect a computer' })).toBeInTheDocument()
    expect(field()).toHaveClass('h-10', 'font-mono')
    expect(field()).toHaveAttribute('placeholder', 'XXXX-XXXX')
    expect(field()).toHaveValue('')
    expect(screen.queryByText(INVALID)).not.toBeInTheDocument()
  })

  it('accepts lower case, spaces and the dash, and sends the code as the server shows it', async () => {
    const onSubmit = vi.fn()
    render(<DeviceCodeForm onSubmit={onSubmit} />)
    await userEvent.type(field(), 'wdjb mjht')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onSubmit).toHaveBeenCalledWith('WDJB-MJHT')
  })

  it('submits with Enter', async () => {
    const onSubmit = vi.fn()
    render(<DeviceCodeForm onSubmit={onSubmit} />)
    await userEvent.type(field(), 'wdjb-mjht{Enter}')
    expect(onSubmit).toHaveBeenCalledWith('WDJB-MJHT')
  })

  it('refuses something that cannot be a code, then clears the error when typing', async () => {
    const onSubmit = vi.fn()
    render(<DeviceCodeForm onSubmit={onSubmit} />)
    await userEvent.type(field(), 'abc')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(field()).toHaveAttribute('aria-invalid', 'true')
    expect(field()).toHaveAccessibleDescription(INVALID)
    await userEvent.type(field(), 'd')
    expect(field()).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText(INVALID)).not.toBeInTheDocument()
  })

  it('shows a bad code from the link with its error at once', () => {
    render(<DeviceCodeForm initialValue="nope" onSubmit={vi.fn()} />)
    expect(field()).toHaveValue('nope')
    expect(screen.getByText(INVALID)).toBeInTheDocument()
  })
})
