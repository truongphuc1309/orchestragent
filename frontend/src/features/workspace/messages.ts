import { ApiError } from '@/shared/api/errors'

export const NAME_MAX_LENGTH = 100

/** What is wrong with a workspace name, or null (backend `WorkspaceName`). */
export function workspaceNameError(name: string): string | null {
  const length = name.trim().length
  if (length === 0) return 'Workspace name is required.'
  return length > NAME_MAX_LENGTH ? `Workspace name must be at most ${NAME_MAX_LENGTH} characters.` : null
}

/** What is wrong with an email to invite, or null (backend `InvitedEmail`, same pattern). */
export function emailError(email: string): string | null {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ? null : 'Enter a valid email address.'
}

/** Temporary trouble, or the server's own words when it gave a reason, or a generic message. */
export function failureMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.retryable) return 'Orchestragent is temporarily unavailable. Try again in a moment.'
    if (error.status === 429) return 'Too many invitations today. Try again tomorrow.'
    if (error.detail !== null && error.code !== null && error.status < 500) return error.detail
  }
  return fallback
}

/**
 * The invite field's message for a refused invitation (canvas page 11). `memberName` names the person when the
 * address belongs to a member of the workspace.
 */
export function inviteError(
  error: unknown,
  { email, workspaceName, memberName }: { email: string; workspaceName: string; memberName?: string },
): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'invitation.already_member':
        return `${memberName ?? email} is already a member of ${workspaceName}.`
      case 'invitation.already_pending':
        return `${email} already has a pending invitation. Resend it instead.`
      case 'invitation.invalid_email':
        return 'Enter a valid email address.'
      case 'invitation.rate_limited':
        return 'Too many invitations today. Try again tomorrow.'
    }
  }
  return failureMessage(error, 'Could not send the invitation. Try again.')
}
