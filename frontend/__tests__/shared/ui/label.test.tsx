import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Label } from '@/shared/ui/label'

describe('Label', () => {
  it('names the field it points to', () => {
    render(
      <>
        <Label htmlFor="name">Name</Label>
        <input id="name" />
      </>,
    )
    expect(screen.getByLabelText('Name')).toHaveAttribute('id', 'name')
  })

  it('is 12 px, semibold and muted, and accepts extra classes', () => {
    render(<Label className="mb-1">Name</Label>)
    expect(screen.getByText('Name')).toHaveClass('text-xs', 'font-semibold', 'text-muted-foreground', 'mb-1')
  })
})
