import { fireEvent, render, renderHook, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CreateIssueContext, useCreateIssueKey, useOpenCreateIssue } from '@/features/issue/createIssue'

describe('useOpenCreateIssue', () => {
  it('is what the workspace layout gave', () => {
    const open = vi.fn()
    const { result } = renderHook(() => useOpenCreateIssue(), {
      wrapper: ({ children }) => <CreateIssueContext.Provider value={open}>{children}</CreateIssueContext.Provider>,
    })
    expect(result.current).toBe(open)
  })

  it('fails loudly outside a workspace page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useOpenCreateIssue())).toThrow('useOpenCreateIssue is used outside a workspace page')
  })
})

describe('useCreateIssueKey', () => {
  function Page({ open, children }: { open: () => void; children?: React.ReactNode }) {
    useCreateIssueKey(open)
    return <main>{children}</main>
  }

  it.each(['c', 'C'])('opens on the key %s, which is then typed nowhere', (key) => {
    const open = vi.fn()
    render(<Page open={open} />)
    // fireEvent answers false when the key was taken (preventDefault).
    expect(fireEvent.keyDown(document.body, { key })).toBe(false)
    expect(open).toHaveBeenCalledOnce()
  })

  it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }, { repeat: true }, { key: 'x' }])(
    'ignores other presses: %j',
    (press) => {
      const open = vi.fn()
      render(<Page open={open} />)
      expect(fireEvent.keyDown(document.body, { key: 'c', ...press })).toBe(true)
      expect(open).not.toHaveBeenCalled()
    },
  )

  it('is a letter while the person types', () => {
    const open = vi.fn()
    render(
      <Page open={open}>
        <input aria-label="one" />
        <textarea aria-label="two" />
        <select aria-label="three" />
      </Page>,
    )
    for (const name of ['one', 'two', 'three']) fireEvent.keyDown(screen.getByLabelText(name), { key: 'c' })
    expect(open).not.toHaveBeenCalled()
  })

  it.each(['dialog', 'alertdialog', 'menu', 'listbox'])('does nothing over an open %s', (role) => {
    const open = vi.fn()
    render(
      <Page open={open}>
        <div role={role} />
      </Page>,
    )
    fireEvent.keyDown(document.body, { key: 'c' })
    expect(open).not.toHaveBeenCalled()
  })

  it('stops listening with the page', () => {
    const open = vi.fn()
    render(<Page open={open} />).unmount()
    fireEvent.keyDown(document.body, { key: 'c' })
    expect(open).not.toHaveBeenCalled()
  })
})
