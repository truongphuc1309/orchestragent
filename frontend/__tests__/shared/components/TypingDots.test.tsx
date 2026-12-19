import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TypingDots } from '@/shared/components/TypingDots'

describe('TypingDots', () => {
  it('is one image labelled "Working" by default', () => {
    render(<TypingDots />)
    expect(screen.getByRole('img', { name: 'Working' })).toBeInTheDocument()
  })

  it('takes another label', () => {
    render(<TypingDots label="Claude Writer is working" />)
    expect(screen.getByRole('img', { name: 'Claude Writer is working' })).toBeInTheDocument()
  })

  it('has three violet dots that bounce one after another and stop for reduced motion', () => {
    render(<TypingDots />)
    const dots = [...screen.getByRole('img').children]
    expect(dots).toHaveLength(3)
    expect(dots.map((dot) => dot.getAttribute('style'))).toEqual([
      'animation-delay: 0ms;',
      'animation-delay: 150ms;',
      'animation-delay: 300ms;',
    ])
    for (const dot of dots) expect(dot).toHaveClass('bg-agent', 'animate-typing', 'motion-reduce:animate-none')
  })

  it('accepts extra classes', () => {
    render(<TypingDots className="ml-1" />)
    expect(screen.getByRole('img')).toHaveClass('ml-1')
  })
})
