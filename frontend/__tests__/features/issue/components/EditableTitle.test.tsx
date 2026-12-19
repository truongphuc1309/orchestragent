import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EditableTitle } from '@/features/issue/components/EditableTitle'

const saves = () => vi.fn<(title: string) => Promise<boolean>>().mockResolvedValue(true)

function renderTitle(onSave = saves(), readOnly = false) {
  render(
    <>
      <EditableTitle issueKey="WEB-12" title="Add dark mode" readOnly={readOnly} onSave={onSave}>
        <a href="/issue">Add dark mode</a>
      </EditableTitle>
      <button>Elsewhere</button>
    </>,
  )
  return onSave
}
const pencil = () => screen.getByRole('button', { name: 'Edit the title of WEB-12' })
const box = () => screen.getByRole('textbox', { name: 'Title of WEB-12' })
const queryBox = () => screen.queryByRole('textbox')

async function type(text: string) {
  await userEvent.click(pencil())
  await userEvent.clear(box())
  await userEvent.type(box(), text)
}

describe('EditableTitle', () => {
  it('opens with the title and the keyboard focus, saves with Enter and gives the focus back to the pencil', async () => {
    const onSave = renderTitle()
    await userEvent.click(pencil())
    expect(box()).toHaveValue('Add dark mode')
    expect(box()).toHaveFocus()
    await userEvent.type(box(), ' now {Enter}')
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Add dark mode now')
    expect(queryBox()).not.toBeInTheDocument()
    expect(pencil()).toHaveFocus()
  })

  it('saves when the box is left, and leaves the focus where it went', async () => {
    const onSave = renderTitle()
    await type('Other')
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Other')
    expect(queryBox()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })

  it('keeps the old title with Escape', async () => {
    const onSave = renderTitle()
    await type('Other{Escape}')
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Add dark mode' })).toBeInTheDocument()
    expect(pencil()).toHaveFocus()
  })

  it('sends nothing for the same title', async () => {
    const onSave = renderTitle()
    await type(' Add dark mode {Enter}')
    expect(onSave).not.toHaveBeenCalled()
    expect(queryBox()).not.toBeInTheDocument()
  })

  it('says that an empty title is not possible', async () => {
    const onSave = renderTitle()
    await type(' {Enter}')
    expect(box()).toBeInvalid()
    expect(box()).toHaveAccessibleDescription('Title must be 1 to 200 characters.')
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Add dark mode' })).toBeInTheDocument()
  })

  it('stays open with the text when it was refused; leaving it then gives up', async () => {
    const onSave = renderTitle(vi.fn().mockResolvedValue(false))
    await type('Other{Enter}')
    expect(box()).toHaveValue('Other')
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(onSave).toHaveBeenCalledOnce()
    expect(screen.getByRole('link', { name: 'Add dark mode' })).toBeInTheDocument()
  })

  it('sends one request while it saves', async () => {
    let answer: (saved: boolean) => void = () => {}
    const onSave = renderTitle(vi.fn().mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve))))
    await type('Other{Enter}{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(box()).toHaveAttribute('aria-busy', 'true')
    expect(onSave).toHaveBeenCalledOnce()
    await act(async () => answer(true))
    expect(queryBox()).not.toBeInTheDocument()
  })

  it('cannot be edited when it is read only', () => {
    renderTitle(saves(), true)
    expect(screen.getByRole('link', { name: 'Add dark mode' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument()
  })
})
