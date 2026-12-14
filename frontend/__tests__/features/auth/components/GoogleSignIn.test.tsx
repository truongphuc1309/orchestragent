import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { GoogleSignIn } from '@/features/auth/components/GoogleSignIn'

function renderSignIn(props: { returnTo?: string | null; error?: string | null; notice?: string | null } = {}) {
  render(<GoogleSignIn returnTo={props.returnTo ?? null} error={props.error ?? null} notice={props.notice ?? null} />)
  return screen.getByRole('link', { name: 'Sign in with Google' })
}

describe('GoogleSignIn', () => {
  it('offers one Google link and nothing to type', () => {
    renderSignIn()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Orchestragent' })).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('Use your Google account. Orchestragent never sees your Google password.')).toBeInTheDocument()
  })

  it('is a 40 px primary link to the server that starts Google sign-in', () => {
    const link = renderSignIn({ returnTo: '/w/acme/issues/WEB-12' })
    expect(link).toHaveAttribute('href', '/oauth2/authorization/google?returnTo=%2Fw%2Facme%2Fissues%2FWEB-12')
    expect(link).toHaveClass('h-10', 'w-full', 'bg-primary')
  })

  it.each(['//evil.com', 'https://evil.com', '/\\evil'])('drops the foreign return address %j', (returnTo) => {
    expect(renderSignIn({ returnTo })).toHaveAttribute('href', '/oauth2/authorization/google?returnTo=%2F')
  })

  it('returns to the start page when no page was asked for', () => {
    expect(renderSignIn()).toHaveAttribute('href', '/oauth2/authorization/google?returnTo=%2F')
  })

  it('shows it is redirecting once pressed', async () => {
    const link = renderSignIn()
    link.addEventListener('click', (event) => event.preventDefault())
    expect(link).not.toHaveAttribute('aria-busy')
    await userEvent.click(link)
    expect(link).toHaveAttribute('aria-busy', 'true')
    expect(link.querySelector('svg')).toHaveClass('animate-spin')
  })

  it.each([
    ['cancelled', 'Sign-in was cancelled. Try again.'],
    ['unverified_email', "Your Google account's email is not verified."],
    [
      'domain_not_allowed',
      'This Google account is not allowed here. Ask your administrator which accounts can sign in.',
    ],
    ['failed', 'Sign-in did not complete. Try again.'],
    ['something_new', 'Sign-in did not complete. Try again.'],
  ])('explains the error %s above the button', (error, message) => {
    const link = renderSignIn({ error })
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows no message without an error or a notice', () => {
    renderSignIn()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it.each([
    ['signed_out', 'You signed out.'],
    ['session_ended', 'Your session ended. Sign in again.'],
  ])('says why the page is shown for the notice %s', (notice, message) => {
    renderSignIn({ notice })
    expect(screen.getByRole('status')).toHaveTextContent(message)
  })

  it('ignores an unknown notice', () => {
    renderSignIn({ notice: 'hello' })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows only the error when both are given', () => {
    renderSignIn({ error: 'cancelled', notice: 'signed_out' })
    expect(screen.getByRole('alert')).toHaveTextContent('Sign-in was cancelled. Try again.')
    expect(screen.queryByText('You signed out.')).not.toBeInTheDocument()
  })
})
