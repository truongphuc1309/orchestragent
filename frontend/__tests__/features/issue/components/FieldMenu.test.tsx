import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FieldMenu } from '@/features/issue/components/FieldMenu'

const OPTIONS = [
  { value: 'a', text: 'Alpha', content: <i>Alpha</i> },
  { value: 'b', text: 'Beta', content: <i>Beta</i> },
]

function renderMenu(props: Partial<Parameters<typeof FieldMenu>[0]> = {}) {
  const onChange = vi.fn()
  render(
    <FieldMenu name="Letter" value="a" text="Alpha" options={OPTIONS} look="field" onChange={onChange} {...props}>
      <b>Alpha</b>
    </FieldMenu>,
  )
  return onChange
}

describe('FieldMenu', () => {
  it('is named after the field and its value, and marks the chosen option', async () => {
    renderMenu()
    await userEvent.click(screen.getByRole('button', { name: 'Letter: Alpha' }))
    expect(screen.getByRole('menuitemradio', { name: 'Alpha' })).toBeChecked()
    expect(screen.getByRole('menuitemradio', { name: 'Beta' })).not.toBeChecked()
  })

  it('answers another value, not the one it has', async () => {
    const onChange = renderMenu()
    await userEvent.click(screen.getByRole('button'))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Alpha' }))
    expect(onChange).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button'))
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Beta' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith('b')
  })

  it('works with the keyboard and keeps the focus on the button', async () => {
    const onChange = renderMenu()
    await userEvent.tab()
    await userEvent.keyboard('{Enter}b{Enter}')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('b')
    expect(screen.getByRole('button')).toHaveFocus()
  })

  it('shows something above the options', async () => {
    renderMenu({ first: <p>First of all</p> })
    await userEvent.click(screen.getByRole('button'))
    expect(screen.getByText('First of all')).toBeInTheDocument()
  })

  it('is only the value when it is read only', () => {
    renderMenu({ readOnly: true })
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says that it is saving or wrong without being disabled', () => {
    renderMenu({ busy: true, invalid: true })
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toBeInvalid()
    expect(button).toBeEnabled()
  })
})
