import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SIDEBAR_COLLAPSED_KEY, useSidebarCollapsed } from '@/shared/hooks/useSidebarCollapsed'

describe('useSidebarCollapsed', () => {
  it('starts open when nothing is stored', () => {
    const { result } = renderHook(() => useSidebarCollapsed())
    expect(result.current[0]).toBe(false)
  })

  it('starts as the browser remembers it, on the first render', () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, 'true')
    const seen: boolean[] = []
    renderHook(() => seen.push(useSidebarCollapsed()[0]))
    expect(seen[0]).toBe(true)
  })

  it('remembers each change', () => {
    const { result } = renderHook(() => useSidebarCollapsed())
    act(() => result.current[1]())
    expect(result.current[0]).toBe(true)
    expect(localStorage.getItem('oa.sidebar.collapsed')).toBe('true')
    act(() => result.current[1]())
    expect(result.current[0]).toBe(false)
    expect(localStorage.getItem('oa.sidebar.collapsed')).toBe('false')
  })

  it('still toggles when the browser refuses to store', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    const { result } = renderHook(() => useSidebarCollapsed())
    act(() => result.current[1]())
    expect(result.current[0]).toBe(true)
    setItem.mockRestore()
  })
})
