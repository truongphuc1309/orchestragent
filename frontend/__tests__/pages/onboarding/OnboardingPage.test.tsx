import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { OnboardingPage } from '@/pages/onboarding/OnboardingPage'

vi.mock('@/features/auth', () => ({ SignedInBar: () => <header>Signed-in bar</header> }))
vi.mock('@/features/workspace', () => ({ Onboarding: () => <p>Onboarding steps</p> }))

describe('OnboardingPage', () => {
  it('puts the onboarding in a card under the signed-in bar', () => {
    render(<OnboardingPage />)
    expect(screen.getByRole('banner')).toHaveTextContent('Signed-in bar')
    expect(screen.getByRole('main')).toHaveTextContent('Onboarding steps')
  })
})
