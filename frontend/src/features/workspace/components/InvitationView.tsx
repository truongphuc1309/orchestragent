import { Ban, Clock, UserRoundX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useSignOut } from '@/features/auth'
import { isApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { useAcceptInvitation, useInvitation } from '../hooks'
import { workspacePath } from '../key'
import { failureMessage } from '../messages'
import { roleLabel } from '../permissions'
import { WorkspaceAvatar } from './WorkspaceAvatar'

function Ended({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby="invitation-title" className="flex flex-col items-center gap-3 text-center">
      {icon}
      <h1 id="invitation-title" className="text-xl leading-6 font-semibold">
        {title}
      </h1>
      {children}
      <Button variant="link" asChild>
        <Link to="/">Go to Orchestragent</Link>
      </Button>
    </section>
  )
}

/** The page behind the link of an invitation email (canvas page 10): join, or why joining is not possible. */
export function InvitationView({ invitationId }: { invitationId: string }) {
  const invitation = useInvitation(invitationId)
  const accept = useAcceptInvitation()
  const signOut = useSignOut()
  const navigate = useNavigate()

  if (invitation.isPending) {
    return (
      <div role="status" aria-label="Loading the invitation" className="flex flex-col items-center gap-3">
        <Skeleton className="size-12" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
    )
  }

  if (invitation.isError) {
    if (isApiError(invitation.error, 404)) {
      return (
        <Ended icon={<Ban aria-hidden="true" className="size-10 text-muted-foreground" />} title="Invitation not found">
          <p className="text-muted-foreground">This link does not lead to an invitation. Check the address in your email.</p>
        </Ended>
      )
    }
    return (
      <Notice
        tone="danger"
        action={
          <Button size="sm" onClick={() => void invitation.refetch()}>
            Try again
          </Button>
        }
      >
        {failureMessage(invitation.error, 'Could not load the invitation.')}
      </Notice>
    )
  }

  const page = invitation.data
  const home = `${workspacePath(page.workspaceKey)}/issues`

  switch (page.state) {
    case 'joined':
      return <Navigate replace to={home} />
    case 'expired':
      return (
        <Ended icon={<Clock aria-hidden="true" className="size-10 text-muted-foreground" />} title="This invitation has expired">
          <p className="text-muted-foreground">
            Invitations to {page.workspaceName} are valid for 7 days. Ask {page.inviterName} to send you a new one.
          </p>
        </Ended>
      )
    case 'revoked':
      return (
        <Ended icon={<Ban aria-hidden="true" className="size-10 text-muted-foreground" />} title="This invitation was revoked">
          <p className="text-muted-foreground">Ask {page.inviterName} if you still need access.</p>
        </Ended>
      )
    case 'used':
      return (
        <Ended icon={<Ban aria-hidden="true" className="size-10 text-muted-foreground" />} title="This invitation was already used">
          <p className="text-muted-foreground">Ask {page.inviterName} if you still need access.</p>
        </Ended>
      )
    case 'other_account':
      return (
        <Ended
          icon={<UserRoundX aria-hidden="true" className="size-10 text-muted-foreground" />}
          title="This invitation is for another account"
        >
          <p className="text-muted-foreground">
            This invitation is for <strong className="text-foreground">{page.invitedEmail}</strong>. You are signed in as{' '}
            <strong className="text-foreground">{page.yourEmail}</strong>. Sign out, then sign in with the Google account of{' '}
            {page.invitedEmail} to join {page.workspaceName}.
          </p>
          <Button loading={signOut.isPending} onClick={() => signOut.mutate()}>
            Sign out
          </Button>
        </Ended>
      )
    case 'valid': {
      const members = page.memberCount === 1 ? '1 member' : `${page.memberCount} members`
      return (
        <section aria-labelledby="invitation-title" className="flex flex-col items-center gap-3 text-center">
          <WorkspaceAvatar name={page.workspaceName} imageUrl={page.workspaceAvatarUrl} size={48} />
          <h1 id="invitation-title" className="text-xl leading-6 font-semibold">
            Join {page.workspaceName}
          </h1>
          <p className="text-muted-foreground">
            {page.inviterName} invited you to join as {roleLabel(page.role)}
          </p>
          <p className="text-xs text-muted-foreground">{members}</p>
          {accept.error !== null && (
            <Notice tone="danger">{failureMessage(accept.error, 'Could not join the workspace. Try again.')}</Notice>
          )}
          <Button
            variant="primary"
            className="w-full"
            loading={accept.isPending}
            onClick={() => accept.mutate(page.id, { onSuccess: (joined) => void navigate(`${workspacePath(joined.key)}/issues`) })}
          >
            Join {page.workspaceName}
          </Button>
          <Button variant="link" asChild>
            <Link to="/">Not now</Link>
          </Button>
        </section>
      )
    }
  }
}
