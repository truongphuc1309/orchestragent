import { createContext, useContext, useEffect } from 'react'

/** Opens the dialog for a new issue; set by the workspace layout around every workspace page. */
export const CreateIssueContext = createContext<(() => void) | null>(null)

export function useOpenCreateIssue(): () => void {
  const open = useContext(CreateIssueContext)
  if (open === null) throw new Error('useOpenCreateIssue is used outside a workspace page')
  return open
}

/** Text is being typed, or something is open over the page that has the keyboard. */
function isBusy(target: EventTarget | null): boolean {
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select') !== null)) return true
  return document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') !== null
}

/** Calls `open` on the key C alone, unless the person is typing or a dialog or menu is open. */
export function useCreateIssueKey(open: () => void): void {
  useEffect(() => {
    function pressed(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'c' || event.repeat || event.defaultPrevented) return
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || isBusy(event.target)) return
      // Or the letter is typed into the title, which has the focus by the time the key is handled.
      event.preventDefault()
      open()
    }
    window.addEventListener('keydown', pressed)
    return () => window.removeEventListener('keydown', pressed)
  }, [open])
}
