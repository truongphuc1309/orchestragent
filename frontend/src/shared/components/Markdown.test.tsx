import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown } from './Markdown'

function show(text: string) {
  return render(<Markdown>{text}</Markdown>)
}

describe('markdown view', () => {
  it('renders emphasis, inline code and lists', () => {
    const { container } = show('**bold** and _italic_ and `code`\n\n- one\n- two\n\n1. first\n2. second')

    expect(screen.getByText('bold').tagName).toBe('STRONG')
    expect(screen.getByText('italic').tagName).toBe('EM')
    expect(screen.getByText('code').tagName).toBe('CODE')
    expect(within(screen.getAllByRole('list')[0] ?? document.body).getAllByRole('listitem')).toHaveLength(2)
    expect(container.querySelector('ol')).not.toBeNull()
  })

  it('renders a fenced block as preformatted text', () => {
    const { container } = show('```ts\nconst a = 1\nconst b = 2\n```')

    const block = container.querySelector('pre')
    expect(block).not.toBeNull()
    expect(block).toHaveTextContent('const a = 1')
    expect(block?.textContent).toContain('\n')
  })

  it('renders GitHub tables, task lists and strikethrough', () => {
    const { container } = show('| a | b |\n| - | - |\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n\n~~gone~~')

    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'a' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '2' })).toBeInTheDocument()
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(2)
    expect(boxes[0]).toBeChecked()
    expect(boxes[1]).not.toBeChecked()
    // Read-only: a task list in a comment is not a form.
    expect(boxes.every((box) => box instanceof HTMLInputElement && box.disabled)).toBe(true)
    expect(container.querySelector('del')).not.toBeNull()
  })

  it('keeps a single line break as a line break', () => {
    const { container } = show('first line\nsecond line')

    expect(container.querySelectorAll('p')).toHaveLength(1)
    expect(container.querySelector('p br')).not.toBeNull()
  })

  it('shows headings one level lower than they are written, so the page keeps its own h1 and h2', () => {
    const { container } = show('# One\n\n## Two\n\n### Three\n\n#### Four')

    expect(container.querySelector('h1')).toBeNull()
    expect(container.querySelector('h2')).toBeNull()
    expect(screen.getByRole('heading', { name: 'One' }).tagName).toBe('H3')
    expect(screen.getByRole('heading', { name: 'Two' }).tagName).toBe('H3')
    expect(screen.getByRole('heading', { name: 'Three' }).tagName).toBe('H4')
    expect(screen.getByRole('heading', { name: 'Four' }).tagName).toBe('H5')
  })

  describe('text that must not run', () => {
    it('shows raw HTML as text instead of making elements', () => {
      const { container } = show('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n<b>not bold</b>')

      expect(container.querySelector('script')).toBeNull()
      expect(container.querySelector('img')).toBeNull()
      expect(container.querySelector('b')).toBeNull()
      expect(container).toHaveTextContent('<script>alert(1)</script>')
      expect(container).toHaveTextContent('<b>not bold</b>')
    })

    it('drops link addresses that run code', () => {
      show('[click](javascript:alert(1)) and [data](data:text/html;base64,AAAA)')

      expect(screen.getByText('click').closest('a')).not.toHaveAttribute('href', expect.stringMatching(/^javascript:/i))
      expect(screen.getByText('data').closest('a')).not.toHaveAttribute('href', expect.stringMatching(/^data:/i))
    })

    it('opens links in a new tab without telling that page where they came from', () => {
      show('[docs](https://example.com/docs) and <https://example.org> and [mail](mailto:a@example.com)')

      for (const name of ['docs', 'https://example.org', 'mail']) {
        const link = screen.getByRole('link', { name })
        expect(link).toHaveAttribute('target', '_blank')
        expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      }
      expect(screen.getByRole('link', { name: 'docs' })).toHaveAttribute('href', 'https://example.com/docs')
    })

    it('turns an image into a link, so the browser never fetches an address the text names', () => {
      const { container } = show('![a diagram](https://tracker.example/pixel.png)\n\n![](https://tracker.example/other.png)')

      expect(container.querySelector('img')).toBeNull()
      expect(screen.getByRole('link', { name: 'a diagram' })).toHaveAttribute('href', 'https://tracker.example/pixel.png')
      expect(screen.getByRole('link', { name: 'https://tracker.example/other.png' })).toBeInTheDocument()
    })
  })
})
