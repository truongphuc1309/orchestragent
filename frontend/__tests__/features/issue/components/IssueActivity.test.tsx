import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IssueActivity } from '@/features/issue/components/IssueActivity'
import { OTHER_PERSON, SAMPLE_ISSUE, SAMPLE_ISSUE_EVENT, SAMPLE_PERSON } from '../../../support/samples'

const MINH = { type: 'person', id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6b03', name: 'Minh Tran', avatarUrl: null } as const
const ASSIGNED = { ...SAMPLE_ISSUE_EVENT, kind: 'assignee', statusFrom: null, statusTo: null } as const

beforeEach(() => {
  vi.setSystemTime('2026-12-19T09:05:00Z')
  return () => vi.useRealTimers()
})

describe('IssueActivity', () => {
  it('starts with who created the issue', () => {
    render(<IssueActivity issue={SAMPLE_ISSUE} events={[]} />)
    expect(screen.getByRole('region', { name: 'Activity' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((line) => line.textContent)).toEqual(['Ana Silva created this issue · yesterday'])
  })

  it.each([
    ['a move', SAMPLE_ISSUE_EVENT, 'moved this from To do to Done'],
    ['the command line', { ...SAMPLE_ISSUE_EVENT, source: 'cli' as const }, 'moved this from To do to Done from the command line'],
    ['a first assignee', { ...ASSIGNED, assigneeTo: OTHER_PERSON }, 'assigned this to Lena Kowalski'],
    ['oneself', { ...ASSIGNED, assigneeTo: SAMPLE_PERSON }, 'assigned this to themselves'],
    ['another assignee', { ...ASSIGNED, assigneeFrom: OTHER_PERSON, assigneeTo: MINH }, 'changed the assignee from Lena Kowalski to Minh Tran'],
    ['from oneself', { ...ASSIGNED, assigneeFrom: SAMPLE_PERSON, assigneeTo: MINH }, 'changed the assignee from themselves to Minh Tran'],
    ['nobody', { ...ASSIGNED, assigneeFrom: OTHER_PERSON }, 'unassigned Lena Kowalski'],
    ['nobody, after oneself', { ...ASSIGNED, assigneeFrom: SAMPLE_PERSON }, 'unassigned themselves'],
  ])('tells %s', (_, event, text) => {
    render(<IssueActivity issue={SAMPLE_ISSUE} events={[event]} />)
    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent(new RegExp(`^Ana Silva ${text} · 5 min`))
  })
})
