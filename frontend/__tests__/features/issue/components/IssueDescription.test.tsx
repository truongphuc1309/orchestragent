import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { IssueDescription } from '@/features/issue/components/IssueDescription'

vi.mock('@/shared/components/Markdown', () => ({
  Markdown: ({ children }: { children: string }) => (
    <div>
      <p>{children}</p>
      <a href="#there">A link</a>
    </div>
  ),
}))
vi.mock('@/shared/components/MarkdownEditor', () => ({
  MarkdownEditor: ({
    onChange,
    onSubmit,
    ...props
  }: Omit<ComponentProps<'textarea'>, 'onChange' | 'onSubmit'> & { onChange: (text: string) => void; onSubmit: () => void }) => (
    <>
      <textarea {...props} onChange={(event) => onChange(event.target.value)} />
      <button onClick={onSubmit}>Ctrl Enter</button>
    </>
  ),
}))

function renderDescription(description = 'Old text', { readOnly = false, saved = true } = {}) {
  const onSave = vi.fn<(text: string) => Promise<boolean>>().mockResolvedValue(saved)
  render(<IssueDescription description={description} readOnly={readOnly} onSave={onSave} />)
  return onSave
}
const box = () => screen.getByRole('textbox', { name: 'Description' })
const button = (name: string) => screen.getByRole('button', { name })

describe('IssueDescription', () => {
  it.each(['Save', 'Ctrl Enter'])('opens with the pencil and saves with %s', async (way) => {
    const onSave = renderDescription()
    await userEvent.click(button('Edit description'))
    expect(box()).toHaveValue('Old text')
    expect(box()).toHaveFocus()
    await userEvent.type(box(), ' and new')
    await userEvent.click(button(way))
    expect(onSave).toHaveBeenCalledExactlyOnceWith('Old text and new')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('opens with a click on the text, not on a link in it', async () => {
    renderDescription()
    await userEvent.click(screen.getByRole('link', { name: 'A link' }))
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await userEvent.click(screen.getByText('Old text'))
    expect(box()).toBeInTheDocument()
  })

  it('does not open while text is being selected to copy it', async () => {
    renderDescription()
    await userEvent.pointer([{ keys: '[MouseLeft>]', target: screen.getByText('Old text'), offset: 0 }, { offset: 4 }, { keys: '[/MouseLeft]' }])
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('forgets the change with Cancel and sends nothing for the same text', async () => {
    const onSave = renderDescription()
    await userEvent.click(button('Edit description'))
    await userEvent.type(box(), ' and new')
    await userEvent.click(button('Cancel'))
    expect(screen.getByText('Old text')).toBeInTheDocument()
    await userEvent.click(button('Edit description'))
    expect(box()).toHaveValue('Old text')
    await userEvent.click(button('Save'))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('keeps the editor and the text when it was refused', async () => {
    renderDescription('Old text', { saved: false })
    await userEvent.click(button('Edit description'))
    await userEvent.type(box(), '!')
    await userEvent.click(button('Save'))
    expect(box()).toHaveValue('Old text!')
    expect(button('Save')).toBeEnabled()
  })

  it('sends one request while it saves', async () => {
    const onSave = renderDescription()
    let answer: (saved: boolean) => void = () => {}
    onSave.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await userEvent.click(button('Edit description'))
    await userEvent.type(box(), '!')
    await userEvent.click(button('Save'))
    expect(box()).toBeDisabled()
    await userEvent.click(button('Ctrl Enter'))
    expect(onSave).toHaveBeenCalledOnce()
    await act(async () => answer(true))
  })

  it('does not send a text that is too long', async () => {
    const onSave = renderDescription('a'.repeat(20_000))
    await userEvent.click(button('Edit description'))
    await userEvent.type(box(), 'b')
    expect(box()).toHaveAccessibleDescription('Description must be at most 20,000 characters.')
    expect(button('Save')).toBeDisabled()
    await userEvent.click(button('Ctrl Enter'))
    expect(onSave).not.toHaveBeenCalled()
  })

  it('invites to write one when there is none', async () => {
    renderDescription('')
    expect(screen.queryByRole('button', { name: 'Edit description' })).not.toBeInTheDocument()
    await userEvent.click(button('Add a description...'))
    expect(box()).toHaveValue('')
  })

  it('cannot be edited when it is read only', async () => {
    renderDescription('Old text', { readOnly: true })
    await userEvent.click(screen.getByText('Old text'))
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says that there is none when it is read only', () => {
    renderDescription('', { readOnly: true })
    expect(screen.getByText('No description')).toBeInTheDocument()
  })
})
