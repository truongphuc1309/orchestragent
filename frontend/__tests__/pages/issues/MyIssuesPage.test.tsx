import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MyIssuesPage } from '@/pages/issues/MyIssuesPage'

describe('MyIssuesPage', () => {
  it('is titled My Issues and says issues are coming', () => {
    render(<MyIssuesPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'My Issues' })).toBeInTheDocument()
    expect(screen.getByText('No issues yet')).toBeInTheDocument()
  })
})
