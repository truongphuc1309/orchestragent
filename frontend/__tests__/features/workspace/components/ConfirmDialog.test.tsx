import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from '@/features/workspace/components/ConfirmDialog'

function renderDialog(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <ConfirmDialog
      open
      title="Leave Acme?"
      description="You lose access to Acme at once."
      confirmLabel="Leave workspace"
      onConfirm={onConfirm}
      onClose={onClose}
      {...props}
    />,
  )
  return { onConfirm, onClose }
}

describe('ConfirmDialog', () => {
  it('asks the question with the consequences', () => {
    renderDialog()
    expect(screen.getByRole('dialog', { name: 'Leave Acme?' })).toHaveAccessibleDescription('You lose access to Acme at once.')
  })

  it('confirms, cancels and closes with Escape', async () => {
    const { onConfirm, onClose } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Leave workspace' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('cannot be closed while the action runs', async () => {
    const { onClose } = renderDialog({ pending: true })
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Leave workspace/ })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows a notice and can forbid the action', () => {
    renderDialog({ disabled: true, notice: <p>You are the only owner.</p> })
    expect(screen.getByText('You are the only owner.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Leave workspace' })).toBeDisabled()
  })

  it('shows nothing while closed', () => {
    renderDialog({ open: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
