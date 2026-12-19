import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MyIssuesPage } from '@/pages/issues/MyIssuesPage'

vi.mock('@/features/issue', () => ({
  CreateIssueButton: () => <button>Create issue</button>,
  IssuesView: (props: { scope: unknown }) => <p data-testid="issues">{JSON.stringify(props)}</p>,
}))

describe('MyIssuesPage', () => {
  it('shows its title, the button and its list', () => {
    render(<MyIssuesPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'My Issues' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create issue' })).toBeInTheDocument()
    expect(screen.getByTestId('issues')).toHaveTextContent('{"scope":{"page":"mine"}}')
  })
})
