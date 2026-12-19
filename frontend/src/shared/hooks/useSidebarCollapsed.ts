import { useStoredFlag } from './useStoredFlag'

export const SIDEBAR_COLLAPSED_KEY = 'oa.sidebar.collapsed'

/** Whether the sidebar shows icons only, kept in this browser. */
export function useSidebarCollapsed(): [boolean, () => void] {
  return useStoredFlag(SIDEBAR_COLLAPSED_KEY)
}
