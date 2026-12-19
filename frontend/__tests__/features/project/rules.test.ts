import { describe, expect, it } from 'vitest'
import { projectNameError, projectPath, suggestProjectKey } from '@/features/project/rules'

describe('suggestProjectKey', () => {
  it.each([
    ['Mobile App', 'MOB'],
    ['Website', 'WEB'],
    ['Ứng dụng', 'UNG'],
    ['Đồ án', 'DOA'],
    ['3D 2', 'D'],
    ['', ''],
  ])('%j → %j', (name, key) => {
    expect(suggestProjectKey(name)).toBe(key)
  })
})

describe('projectNameError', () => {
  it('requires a name of at most 80 characters, spaces around it not counted', () => {
    expect(projectNameError('  ')).toBe('Name is required.')
    expect(projectNameError(` ${'a'.repeat(80)} `)).toBeNull()
    expect(projectNameError('a'.repeat(81))).toBe('Name must be at most 80 characters.')
  })
})

describe('projectPath', () => {
  it('is the key in lower case below the workspace', () => {
    expect(projectPath('/w/acme', 'WEB')).toBe('/w/acme/projects/web')
  })
})
