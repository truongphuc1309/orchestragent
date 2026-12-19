import { describe, expect, it } from 'vitest'
import { issueDetailsSchema, issueListSchema, issueSchema } from '@/features/issue/schemas'
import { SAMPLE_ISSUE, SAMPLE_ISSUE_EVENT } from '../../support/samples'

describe('issue schemas', () => {
  it('read a list, an issue that nobody has, and the details', () => {
    expect(issueListSchema.parse({ issues: [SAMPLE_ISSUE], more: true })).toEqual({ issues: [SAMPLE_ISSUE], more: true })
    expect(issueSchema.parse({ ...SAMPLE_ISSUE, assignee: null }).assignee).toBeNull()
    const details = { issue: SAMPLE_ISSUE, description: '', events: [SAMPLE_ISSUE_EVENT, { ...SAMPLE_ISSUE_EVENT, source: 'cli' }] }
    expect(issueDetailsSchema.parse(details)).toEqual(details)
  })

  it.each([
    ['a key without a number', { key: 'WEB' }],
    ['number zero', { key: 'WEB-0' }],
    ['an unknown priority', { priority: 'later' }],
    ['a picture from somewhere else', { creator: { ...SAMPLE_ISSUE.creator, avatarUrl: 'https://example.com/a.png' } }],
    ['no status', { status: undefined }],
  ])('refuse %s', (_, change) => {
    expect(issueSchema.safeParse({ ...SAMPLE_ISSUE, ...change }).success).toBe(false)
  })

  it('refuse an event of an unknown kind', () => {
    const events = [{ ...SAMPLE_ISSUE_EVENT, kind: 'title' }]
    expect(issueDetailsSchema.safeParse({ issue: SAMPLE_ISSUE, description: '', events }).success).toBe(false)
  })
})
