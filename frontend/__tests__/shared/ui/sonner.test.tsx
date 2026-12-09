import { act, render, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { describe, expect, it } from 'vitest'
import { Toaster } from '@/shared/ui/sonner'

describe('Toaster', () => {
  it('shows a toast with the coloured icon of its kind', async () => {
    render(<Toaster />)
    act(() => {
      toast.success('Issue WEB-12 created')
    })
    const toastElement = (await screen.findByText('Issue WEB-12 created')).closest('[data-sonner-toast]')
    expect(toastElement?.querySelector('svg')).toHaveClass('text-success')
  })

  it.each([
    ['error', 'text-danger'],
    ['warning', 'text-warning'],
    ['info', 'text-info'],
  ] as const)('uses the %s icon colour %s', async (kind, colour) => {
    render(<Toaster />)
    act(() => {
      toast[kind]('Message')
    })
    const toastElement = (await screen.findByText('Message')).closest('[data-sonner-toast]')
    expect(toastElement?.querySelector('svg')).toHaveClass(colour)
  })

  it('takes the theme and the position from its caller', async () => {
    render(<Toaster theme="dark" position="bottom-right" />)
    act(() => {
      toast('Saved')
    })
    await screen.findByText('Saved')
    const list = document.querySelector('[data-sonner-toaster]')
    expect(list).toHaveAttribute('data-sonner-theme', 'dark')
    expect(list).toHaveAttribute('data-y-position', 'bottom')
    expect(list).toHaveAttribute('data-x-position', 'right')
  })

  it('draws toasts on the popover surface with the overlay shadow', async () => {
    render(<Toaster />)
    act(() => {
      toast('Saved')
    })
    const toastElement = (await screen.findByText('Saved')).closest('[data-sonner-toast]')
    expect(toastElement).toHaveClass('shadow-overlay!')
    expect(document.querySelector('[data-sonner-toaster]')?.getAttribute('style')).toContain('--normal-bg: var(--popover)')
  })
})
