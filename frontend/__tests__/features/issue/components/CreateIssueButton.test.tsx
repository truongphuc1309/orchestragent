import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CreateIssueButton } from '@/features/issue/components/CreateIssueButton'

const state = vi.hoisted(() => ({ open: vi.fn() }))
vi.mock('@/features/issue/createIssue', () => ({ useOpenCreateIssue: () => state.open }))

it('CreateIssueButton opens the dialog of the workspace', async () => {
  render(<CreateIssueButton />)
  await userEvent.click(screen.getByRole('button', { name: 'Create issue' }))
  expect(state.open).toHaveBeenCalledOnce()
})
