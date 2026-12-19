import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { CurrentWorkspaceContext, useCurrentWorkspace } from '@/features/workspace/currentWorkspace'
import type { Workspace } from '@/features/workspace/schemas'
import { SAMPLE_WORKSPACE } from '../../support/samples'

describe('useCurrentWorkspace', () => {
  it('gives the workspace the layout provides', () => {
    const workspace: Workspace = { ...SAMPLE_WORKSPACE }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <CurrentWorkspaceContext.Provider value={workspace}>{children}</CurrentWorkspaceContext.Provider>
    )
    expect(renderHook(() => useCurrentWorkspace(), { wrapper }).result.current).toBe(workspace)
  })

  it('fails loudly outside a workspace page', () => {
    expect(() => renderHook(() => useCurrentWorkspace())).toThrow(
      'useCurrentWorkspace is used outside a workspace page',
    )
  })
})
