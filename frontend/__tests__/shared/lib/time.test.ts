import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, formatRelative } from '@/shared/lib/time'

const NOW = new Date('2026-12-13T12:00:00Z')

describe('formatRelative', () => {
  it.each([
    ['2026-12-13T11:59:30Z', 'just now'],
    ['2026-12-13T12:00:20Z', 'just now'],
    ['2026-12-13T11:55:00Z', '5 min ago'],
    ['2026-12-13T11:00:01Z', '59 min ago'],
    ['2026-12-13T09:00:00Z', '3 h ago'],
    ['2026-12-12T11:00:00Z', 'yesterday'],
    ['2026-12-10T12:00:00Z', '3 days ago'],
    ['2026-12-06T12:00:01Z', '6 days ago'],
  ])('reads %s as %j', (iso, text) => {
    expect(formatRelative(iso, NOW)).toBe(text)
  })

  it('shows the full date from 7 days on', () => {
    expect(formatRelative('2026-12-06T12:00:00Z', NOW)).toBe(formatDate('2026-12-06T12:00:00Z'))
    expect(formatRelative('2026-11-02T14:00:00Z', NOW)).toBe('Nov 2, 2026')
  })

  it('compares with the current time by default', () => {
    expect(formatRelative(new Date().toISOString())).toBe('just now')
  })
})

describe('formatDate', () => {
  it('writes the month short, the day and the year', () => {
    expect(formatDate('2026-12-01T12:00:00Z')).toBe('Dec 1, 2026')
  })
})

describe('formatDateTime', () => {
  it('adds the time to the date', () => {
    const text = formatDateTime('2026-12-01T12:00:00Z')
    expect(text).toContain('Dec 1, 2026')
    expect(text).toMatch(/\d{2}:\d{2}/)
  })
})
