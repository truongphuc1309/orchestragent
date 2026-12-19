import { describe, expect, it } from 'vitest'
import { cleanKeyInput, homePath, isValidKey, suggestKey, workspacePath } from '@/features/workspace/key'

describe('suggestKey', () => {
  it.each([
    ['Acme', 'ACME'],
    ['Studio Nine', 'SN'],
    ['  acme  corp  ', 'AC'],
    ['Orchestragent', 'ORCH'],
    ['École Normale', 'EN'],
    ['Đà Nẵng', 'DN'],
    ['Phòng Kỹ Thuật Số Một', 'PKTS'],
    ['A', 'A'],
    ['42 Labs', 'LABS'],
    ['', ''],
    ['!!!', ''],
  ])('suggests %j → %j', (name, key) => {
    expect(suggestKey(name)).toBe(key)
  })
})

describe('cleanKeyInput', () => {
  it('keeps capital letters only, at most 10', () => {
    expect(cleanKeyInput('ac-me 1')).toBe('ACME')
    expect(cleanKeyInput('abcdefghijklmn')).toBe('ABCDEFGHIJ')
    expect(cleanKeyInput('é')).toBe('')
  })
})

describe('isValidKey', () => {
  it.each([
    ['AC', true],
    ['ABCDEFGHIJ', true],
    ['A', false],
    ['ABCDEFGHIJK', false],
    ['acme', false],
    ['AC1', false],
    ['', false],
  ])('%j is valid: %s', (key, valid) => {
    expect(isValidKey(key)).toBe(valid)
  })
})

describe('workspacePath', () => {
  it('is the key in lower case under /w/', () => {
    expect(workspacePath('ACME')).toBe('/w/acme')
  })
})

describe('homePath', () => {
  it('is My Issues of the workspace', () => {
    expect(homePath('ACME')).toBe('/w/acme/my-issues')
  })
})
