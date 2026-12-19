import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'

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

  it('gives the keyboard focus to what it is told when it closes', async () => {
    const question = (open: boolean) => (
      <>
        <button>Menu</button>
        <ConfirmDialog
          open={open}
          title="Delete WEB-12?"
          description="It is gone for everyone."
          confirmLabel="Delete issue"
          returnFocusTo={() => screen.getByText('Menu')}
          onConfirm={vi.fn()}
          onClose={vi.fn()}
        />
      </>
    )
    const { rerender } = render(question(true))
    expect(screen.getByText('Menu')).not.toHaveFocus()
    rerender(question(false))
    // Radix gives the focus back a moment after the dialog is gone.
    await waitFor(() => expect(screen.getByText('Menu')).toHaveFocus())
  })
})
