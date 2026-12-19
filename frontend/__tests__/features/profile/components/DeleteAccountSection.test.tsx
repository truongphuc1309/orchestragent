import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DeleteAccountSection } from '@/features/profile/components/DeleteAccountSection'

describe('DeleteAccountSection', () => {
  it('says what deleting would do and that it is not available yet', () => {
    render(<DeleteAccountSection />)
    const section = screen.getByRole('region', { name: 'Dangerous Section' })
    expect(section).toHaveTextContent(
      'Permanently deletes your account and all your data. This cannot be undone.',
    )
    expect(screen.getByText('Not available yet.')).toBeVisible()
  })

  it('has a button that cannot be used, and says why', async () => {
    render(<DeleteAccountSection />)
    const button = screen.getByRole('button', { name: 'Delete Account' })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('Not available yet.')
    await userEvent.tab()
    expect(button).not.toHaveFocus()
  })
})
