import { useCallback, useState } from 'react'

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

/**
 * A yes/no choice about the look of the app, kept in this browser (off until chosen). Read during the first render, so
 * nothing is painted one way and then snaps to the other.
 */
export function useStoredFlag(key: string): [boolean, () => void] {
  const [on, setOn] = useState(() => read(key))
  const toggle = useCallback(() => {
    setOn((current) => {
      const next = !current
      try {
        localStorage.setItem(key, String(next))
      } catch {
        // Storage refused (private mode): the choice lasts until the page is reloaded.
      }
      return next
    })
  }, [key])
  return [on, toggle]
}
