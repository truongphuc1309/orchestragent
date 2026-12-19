import { describe, expect, it } from 'vitest'
import { emailError, failureMessage, inviteError, workspaceNameError } from '@/features/workspace/messages'
import { ApiError } from '@/shared/api/errors'

describe('workspaceNameError', () => {
  it('requires a name of at most 100 characters, spaces around it not counted', () => {
    expect(workspaceNameError('   ')).toBe('Workspace name is required.')
    expect(workspaceNameError('Acme')).toBeNull()
    expect(workspaceNameError(` ${'a'.repeat(100)} `)).toBeNull()
    expect(workspaceNameError('a'.repeat(101))).toBe('Workspace name must be at most 100 characters.')
  })
})

describe('emailError', () => {
  it.each([
    ['sam@acme.dev', null],
    [' sam@acme.dev ', null],
    ['sam@acme', 'Enter a valid email address.'],
    ['sam acme.dev', 'Enter a valid email address.'],
    ['', 'Enter a valid email address.'],
  ])('%j → %j', (email, message) => {
    expect(emailError(email)).toBe(message)
  })
})

describe('failureMessage', () => {
  it('says temporary trouble is temporary', () => {
    expect(failureMessage(new ApiError({ status: 503 }), 'x')).toBe(
      'Orchestragent is temporarily unavailable. Try again in a moment.',
    )
    expect(failureMessage(new ApiError({ status: 0 }), 'x')).toBe(
      'Orchestragent is temporarily unavailable. Try again in a moment.',
    )
  })

  it("uses the server's reason for a refused request, the fallback otherwise", () => {
    expect(
      failureMessage(
        new ApiError({
          status: 409,
          code: 'member.last_owner',
          detail: 'Last owner.',
        }),
        'x',
      ),
    ).toBe('Last owner.')
    expect(failureMessage(new ApiError({ status: 500, code: 'internal', detail: 'Boom' }), 'Fallback')).toBe('Fallback')
    expect(failureMessage(new ApiError({ status: 400 }), 'Fallback')).toBe('Fallback')
    expect(failureMessage(new Error('parse'), 'Fallback')).toBe('Fallback')
  })

  it('names the daily limit', () => {
    expect(failureMessage(new ApiError({ status: 429, code: 'invitation.rate_limited' }), 'x')).toBe(
      'Too many invitations today. Try again tomorrow.',
    )
  })
})

describe('inviteError', () => {
  const context = { email: 'lena@acme.dev', workspaceName: 'Acme' }

  it('names the member when the address is one', () => {
    const error = new ApiError({
      status: 409,
      code: 'invitation.already_member',
    })
    expect(inviteError(error, { ...context, memberName: 'Lena Kowalski' })).toBe(
      'Lena Kowalski is already a member of Acme.',
    )
    expect(inviteError(error, context)).toBe('lena@acme.dev is already a member of Acme.')
  })

  it.each([
    ['invitation.already_pending', 409, 'lena@acme.dev already has a pending invitation. Resend it instead.'],
    ['invitation.invalid_email', 400, 'Enter a valid email address.'],
    ['invitation.rate_limited', 429, 'Too many invitations today. Try again tomorrow.'],
  ])('%s → its message', (code, status, message) => {
    expect(inviteError(new ApiError({ status, code }), context)).toBe(message)
  })

  it('falls back on the general messages', () => {
    expect(inviteError(new ApiError({ status: 503 }), context)).toBe(
      'Orchestragent is temporarily unavailable. Try again in a moment.',
    )
    expect(inviteError(new Error('x'), context)).toBe('Could not send the invitation. Try again.')
  })
})
