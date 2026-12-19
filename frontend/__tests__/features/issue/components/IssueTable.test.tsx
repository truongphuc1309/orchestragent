import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { IssueTable } from '@/features/issue/components/IssueTable'
import type { Issue } from '@/features/issue/schemas'
import { SAMPLE_CHOICES, SAMPLE_ISSUE } from '../../../support/samples'

vi.mock('@/features/issue/components/IssueRow', () => ({
  IssueRow: ({ issue, base, workspaceId, showProject }: { issue: Issue; base: string; workspaceId: string; showProject: boolean }) => (
    <tr>
      <td>{[issue.key, workspaceId, base, showProject].join(' ')}</td>
    </tr>
  ),
}))

const ISSUES = [{ ...SAMPLE_ISSUE }, { ...SAMPLE_ISSUE, id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b9a02', key: 'WEB-3' }]
const heads = () => screen.getAllByRole('columnheader').map((head) => head.textContent)

describe('IssueTable', () => {
  it('is a named table with the issues in the order it got them', () => {
    render(<IssueTable caption="All issues" workspaceId="ws" base="/w/acme" issues={ISSUES} choices={SAMPLE_CHOICES} showProject />)
    expect(screen.getByRole('table', { name: 'All issues' })).toBeInTheDocument()
    expect(heads()).toEqual(['Key', 'Title', 'Project', 'Status', 'Priority', 'Assignee', 'Updated'])
    expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['WEB-12 ws /w/acme true', 'WEB-3 ws /w/acme true'])
  })

  it('has no project column on the page of a project', () => {
    render(<IssueTable caption="Issues" workspaceId="ws" base="/w/acme" issues={ISSUES} choices={SAMPLE_CHOICES} showProject={false} />)
    expect(heads()).not.toContain('Project')
  })
})
