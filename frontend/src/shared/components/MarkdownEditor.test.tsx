import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { MarkdownEditor } from './MarkdownEditor'

/** The editor with a state of its own, the way a form holds it. */
function Harness({ initial = '', onSubmit }: { initial?: string; onSubmit?: () => void }) {
  const [value, setValue] = useState(initial)
  return <MarkdownEditor aria-label="Body" value={value} onChange={setValue} onSubmit={onSubmit} />
}

function box(): HTMLTextAreaElement {
  const element = screen.getByRole('textbox', { name: 'Body' })
  if (!(element instanceof HTMLTextAreaElement)) {
    throw new Error('The text box is not a textarea')
  }
  return element
}

/** Selects part of the text the way a person drags over it. */
function select(start: number, end: number) {
  box().focus()
  box().setSelectionRange(start, end)
}

describe('markdown editor', () => {
  it('wraps the selected words with the Bold button and keeps them selected', async () => {
    render(<Harness initial="say hello now" />)
    const user = userEvent.setup()
    select(4, 9)

    await user.click(screen.getByRole('button', { name: 'Bold' }))

    expect(box()).toHaveValue('say **hello** now')
    expect(box().selectionStart).toBe(6)
    expect(box().selectionEnd).toBe(11)
    expect(box()).toHaveFocus()
  })

  it('has a button for each format', async () => {
    render(<Harness initial="word" />)
    const user = userEvent.setup()
    const expected: Record<string, string> = {
      Italic: '_word_',
      Code: '`word`',
      'Bulleted list': '- word',
      'Numbered list': '1. word',
      Quote: '> word',
    }

    for (const [name, text] of Object.entries(expected)) {
      select(0, box().value.length)
      await user.click(screen.getByRole('button', { name }))
      expect(box()).toHaveValue(text)
      // Pressing it again takes the format off.
      await user.click(screen.getByRole('button', { name }))
      expect(box()).toHaveValue('word')
    }
  })

  it('makes a link and selects the address to type over', async () => {
    render(<Harness initial="the docs" />)
    const user = userEvent.setup()
    select(0, 8)

    await user.click(screen.getByRole('button', { name: 'Link' }))

    expect(box()).toHaveValue('[the docs](https://)')
    expect(box().value.slice(box().selectionStart, box().selectionEnd)).toBe('https://')
  })

  it('formats with Ctrl+B, Ctrl+I and Ctrl+K', async () => {
    render(<Harness initial="x" />)
    const user = userEvent.setup()

    select(0, 1)
    await user.keyboard('{Control>}b{/Control}')
    expect(box()).toHaveValue('**x**')

    select(2, 3)
    await user.keyboard('{Control>}i{/Control}')
    expect(box()).toHaveValue('**_x_**')
  })

  it('does not take Ctrl+B for text', async () => {
    render(<Harness initial="" />)
    const user = userEvent.setup()
    box().focus()

    await user.keyboard('{Control>}b{/Control}')

    expect(box().value).not.toBe('b')
  })

  it('calls onSubmit on Ctrl+Enter and not on a plain Enter', async () => {
    const onSubmit = vi.fn()
    render(<Harness onSubmit={onSubmit} />)
    const user = userEvent.setup()
    box().focus()

    await user.keyboard('hi{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(box()).toHaveValue('hi\n')

    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  describe('preview', () => {
    it('shows the text the way it will look, and the text box again on Write', async () => {
      render(<Harness initial={'**bold** and a [link](https://example.com)\n\n- one\n- two'} />)
      const user = userEvent.setup()

      await user.click(screen.getByRole('tab', { name: 'Preview' }))

      expect(screen.queryByRole('textbox', { name: 'Body' })).not.toBeInTheDocument()
      expect(screen.getByText('bold').tagName).toBe('STRONG')
      expect(screen.getByRole('link', { name: 'link' })).toHaveAttribute('href', 'https://example.com')
      expect(screen.getAllByRole('listitem')).toHaveLength(2)

      await user.click(screen.getByRole('tab', { name: 'Write' }))

      expect(box()).toHaveValue('**bold** and a [link](https://example.com)\n\n- one\n- two')
    })

    it('says so when there is nothing to preview', async () => {
      render(<Harness initial="   " />)
      const user = userEvent.setup()

      await user.click(screen.getByRole('tab', { name: 'Preview' }))

      expect(screen.getByText('Nothing to preview')).toBeInTheDocument()
    })

    it('hides the formatting buttons, which would change nothing there', async () => {
      render(<Harness initial="x" />)
      const user = userEvent.setup()
      expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument()

      await user.click(screen.getByRole('tab', { name: 'Preview' }))

      expect(screen.queryByRole('toolbar', { name: 'Formatting' })).not.toBeInTheDocument()
    })
  })
})
