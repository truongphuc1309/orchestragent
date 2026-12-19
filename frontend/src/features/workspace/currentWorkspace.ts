import { createContext, useContext } from 'react'
import type { Workspace } from './schemas'

/** The workspace of the page being shown; set by the workspace layout around every workspace page. */
export const CurrentWorkspaceContext = createContext<Workspace | null>(null)

export function useCurrentWorkspace(): Workspace {
  const workspace = useContext(CurrentWorkspaceContext)
  if (workspace === null) throw new Error('useCurrentWorkspace is used outside a workspace page')
  return workspace
}
