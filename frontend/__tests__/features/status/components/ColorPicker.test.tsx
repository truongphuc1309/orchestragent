import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { ColorPicker } from '@/features/status/components/ColorPicker'
import type { StatusColor } from '@/features/status/schemas'

function Picker() {
  const [color, setColor] = useState<StatusColor>('blue')
  return <ColorPicker value={color} onChange={setColor} />
}

describe('ColorPicker', () => {
  it('offers the nine colours by name, the chosen one written out', () => {
    render(<Picker />)
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual([
      'Grey', 'Blue', 'Green', 'Yellow', 'Red', 'Purple', 'Orange', 'Teal', 'Pink',
    ])
    expect(screen.getByRole('radiogroup', { name: 'Colour: Blue' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Blue' })).toBeChecked()
  })

  it('chooses with the mouse and with the arrow keys', async () => {
    render(<Picker />)
    await userEvent.click(screen.getByTitle('Pink'))
    expect(screen.getByRole('radiogroup', { name: 'Colour: Pink' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Red' }))
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Purple' })).toHaveFocus()
  })
})
