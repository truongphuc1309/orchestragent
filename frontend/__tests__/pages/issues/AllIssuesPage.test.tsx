import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AllIssuesPage } from '@/pages/issues/AllIssuesPage'

vi.mock('@/features/issue', () => ({
  CreateIssueButton: () => <button>Create issue</button>,
  IssuesView: (props: { scope: unknown }) => <p data-testid="issues">{JSON.stringify(props)}</p>,
}))

describe('AllIssuesPage', () => {
  it('shows its title, the button and its list', () => {
    render(<AllIssuesPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'All issues' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create issue' })).toBeInTheDocument()
    expect(screen.getByTestId('issues')).toHaveTextContent('{"scope":{"page":"all"}}')
  })
})
