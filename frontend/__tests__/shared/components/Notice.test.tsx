import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Notice } from '@/shared/components/Notice'

describe('Notice', () => {
  it.each([
    ['danger', 'alert'],
    ['warning', 'alert'],
    ['info', 'status'],
    ['success', 'status'],
  ] as const)('announces the %s tone as %s, in its colours', (tone, role) => {
    render(<Notice tone={tone}>Message</Notice>)
    const notice = screen.getByRole(role)
    expect(notice).toHaveTextContent('Message')
    expect(notice).toHaveAttribute('data-tone', tone)
    expect(notice).toHaveClass('bg-' + tone + '-subtle', 'text-' + tone)
  })

  it('is information by default', () => {
    render(<Notice>Saved.</Notice>)
    expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'info')
  })

  it('has a decorative icon', () => {
    render(<Notice tone="danger">Could not load issues.</Notice>)
    expect(screen.getByRole('alert').querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows an action next to the message', () => {
    render(
      <Notice tone="danger" action={<button type="button">Try again</button>}>
        Could not load issues.
      </Notice>,
    )
    expect(screen.getByRole('alert')).toContainElement(screen.getByRole('button', { name: 'Try again' }))
  })

  it('accepts extra classes', () => {
    render(<Notice className="mt-2">Saved.</Notice>)
    expect(screen.getByRole('status')).toHaveClass('mt-2', 'rounded-md')
  })
})
