import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { IssueFilters } from '@/features/issue/components/IssueFilters'
import { NO_FILTERS, UNASSIGNED, type IssueFilterValues } from '@/features/issue/filters'
import { OTHER_MEMBER, SAMPLE_CHOICES, SAMPLE_STATUSES } from '../../../support/samples'

vi.mock('@/features/status', () => ({ StatusLozenge: ({ status }: { status: { name: string } }) => <span>{status.name}</span> }))

function renderFilters({ start = NO_FILTERS, showProject = true, choices = SAMPLE_CHOICES } = {}) {
  const onChange = vi.fn<(filters: IssueFilterValues) => void>()
  function Page() {
    const [filters, setFilters] = useState(start)
    return (
      <IssueFilters
        filters={filters}
        choices={choices}
        showProject={showProject}
        onChange={(next) => {
          onChange(next)
          setFilters(next)
        }}
      />
    )
  }
  render(<Page />)
  return onChange
}
const option = (name: string | RegExp) => screen.getByRole('menuitemcheckbox', { name })

describe('IssueFilters', () => {
  it('ticks several values while the menu stays open, and unticks them', async () => {
    const onChange = renderFilters()
    await userEvent.click(screen.getByRole('button', { name: 'Filter by status' }))
    await userEvent.click(option('To do'))
    await userEvent.click(option('Done'))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTERS, statuses: [SAMPLE_STATUSES[0].id, SAMPLE_STATUSES[2].id] })
    await userEvent.click(option('To do'))
    expect(onChange).toHaveBeenLastCalledWith({ ...NO_FILTERS, statuses: [SAMPLE_STATUSES[2].id] })
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Filter by status, 1 chosen' })).toHaveTextContent('Status (1)')
  })

  it.each([
    ['project', /Website/, { projects: ['WEB'] }],
    ['assignee', 'Unassigned', { assignees: [UNASSIGNED] }],
    ['assignee', 'Lena Kowalski', { assignees: [OTHER_MEMBER.userId] }],
    ['priority', 'Urgent', { priorities: ['urgent'] }],
  ])('filters by %s: %s', async (filter, name, change) => {
    const onChange = renderFilters()
    await userEvent.click(screen.getByRole('button', { name: `Filter by ${filter}` }))
    await userEvent.click(option(name))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...NO_FILTERS, ...change })
  })

  it('clears everything at once, offered only when something is chosen', async () => {
    const onChange = renderFilters({ start: { ...NO_FILTERS, projects: ['WEB'], priorities: ['low'] } })
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(NO_FILTERS)
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })

  it('has no project filter on the page of a project', () => {
    renderFilters({ showProject: false })
    expect(screen.queryByRole('button', { name: 'Filter by project' })).not.toBeInTheDocument()
  })

  it('says so when there is nothing to choose', async () => {
    renderFilters({ choices: { ...SAMPLE_CHOICES, projects: [] } })
    await userEvent.click(screen.getByRole('button', { name: 'Filter by project' }))
    expect(screen.getByText('Nothing to choose yet')).toBeInTheDocument()
  })
})
