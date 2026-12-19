import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useStoredFlag } from '@/shared/hooks/useStoredFlag'

describe('useStoredFlag', () => {
  it('is off until chosen, then remembered under its own key', () => {
    const { result } = renderHook(() => useStoredFlag('oa.test'))
    expect(result.current[0]).toBe(false)
    act(() => result.current[1]())
    expect(result.current[0]).toBe(true)
    expect(localStorage.getItem('oa.test')).toBe('true')
    expect(renderHook(() => useStoredFlag('oa.test')).result.current[0]).toBe(true)
    expect(renderHook(() => useStoredFlag('oa.other')).result.current[0]).toBe(false)
  })

  it('works without storage', () => {
    const refuse = () => {
      throw new Error('refused')
    }
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    const { result } = renderHook(() => useStoredFlag('oa.test'))
    expect(result.current[0]).toBe(false)
    act(() => result.current[1]())
    expect(result.current[0]).toBe(true)
    get.mockRestore()
    set.mockRestore()
  })
})
