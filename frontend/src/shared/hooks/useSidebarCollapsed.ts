import { useCallback, useState } from 'react'

export const SIDEBAR_COLLAPSED_KEY = 'oa.sidebar.collapsed'

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true'
  } catch {
    return false
  }
}

/**
 * Whether the sidebar shows icons only, kept in this browser. Read during the first render, so the shell never
 * paints open and then snaps shut.
 */
export function useSidebarCollapsed(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const toggle = useCallback(() => {
    setCollapsed((current) => {
      const next = !current
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next))
      } catch {
        // Storage refused (private mode): the choice lasts until the page is reloaded.
      }
      return next
    })
  }, [])
  return [collapsed, toggle]
}
