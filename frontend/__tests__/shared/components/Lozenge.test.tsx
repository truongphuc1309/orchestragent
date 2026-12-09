import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Lozenge } from '@/shared/components/Lozenge'
import { TONES } from '@constants/tones'

describe('Lozenge', () => {
  it.each(TONES)('paints the %s tone with its subtle background and text token', (tone) => {
    render(<Lozenge tone={tone}>Label</Lozenge>)
    const lozenge = screen.getByText('Label')
    expect(lozenge).toHaveAttribute('data-tone', tone)
    expect(lozenge).toHaveClass('bg-' + tone + '-subtle', 'text-' + tone)
  })

  it('is neutral when no tone is given', () => {
    render(<Lozenge>To do</Lozenge>)
    expect(screen.getByText('To do')).toHaveAttribute('data-tone', 'neutral')
    expect(screen.getByText('To do')).toHaveClass('bg-neutral-subtle', 'text-neutral')
  })

  it('is a small uppercase label', () => {
    render(<Lozenge>Done</Lozenge>)
    expect(screen.getByText('Done')).toHaveClass('h-4', 'uppercase', 'text-2xs', 'font-bold')
  })

  it('passes other attributes on and lets extra classes win', () => {
    render(
      <Lozenge title="Status" className="px-2">
        Done
      </Lozenge>,
    )
    const lozenge = screen.getByTitle('Status')
    expect(lozenge).toHaveClass('px-2')
    expect(lozenge).not.toHaveClass('px-1')
  })
})
