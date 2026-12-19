import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusDot } from '@/shared/components/StatusDot'
import type { Tone } from '@constants/tones'

const EXPECTED: [Tone, string][] = [
  ['neutral', 'bg-input'],
  ['info', 'bg-info'],
  ['success', 'bg-success'],
  ['warning', 'bg-warning'],
  ['danger', 'bg-danger'],
  ['discovery', 'bg-agent'],
  ['orange', 'bg-orange'],
  ['teal', 'bg-teal'],
  ['pink', 'bg-pink'],
]

describe('StatusDot', () => {
  it.each(EXPECTED)('paints the %s tone with %s', (tone, colour) => {
    const { container } = render(<StatusDot tone={tone} />)
    expect(container.firstElementChild).toHaveClass(colour)
    expect(container.firstElementChild).toHaveAttribute('data-tone', tone)
  })

  it('is neutral by default', () => {
    const { container } = render(<StatusDot />)
    expect(container.firstElementChild).toHaveClass('bg-input')
  })

  it('is hidden from screen readers, because the status name next to it says the same', () => {
    const { container } = render(<StatusDot tone="info" />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })

  it('is an 8 px round dot and accepts extra classes', () => {
    const { container } = render(<StatusDot className="mr-1" />)
    expect(container.firstElementChild).toHaveClass('size-2', 'rounded-full', 'mr-1')
  })
})
