import { Mail } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Lozenge } from '@/shared/components/Lozenge'
import { Notice } from '@/shared/components/Notice'
import { formatRelative } from '@/shared/lib/time'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { usePendingInvitations, useResendInvitation, useRevokeInvitation } from '../hooks'
import { failureMessage } from '../messages'
import { canInvite, roleLabel } from '../permissions'
import type { Invitation, Workspace } from '../schemas'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { roleTone } from '../roleTone'

/** Invitations not used yet, newest first; an expired one stays, marked, until it is resent or revoked. */
export function PendingInvitations({ workspace }: { workspace: Workspace }) {
  const invitations = usePendingInvitations(workspace.id)
  const resend = useResendInvitation(workspace.id)
  const revoke = useRevokeInvitation(workspace.id)
  const [revoking, setRevoking] = useState<Invitation | null>(null)

  function again(invitation: Invitation) {
    resend.mutate(invitation.id, {
      onSuccess: () => toast.success(`Invitation sent again to ${invitation.email}`),
      onError: (error) => toast.error(failureMessage(error, 'Could not resend the invitation. Try again.')),
    })
  }

  function confirmRevoke() {
    if (revoking === null) return
    revoke.mutate(revoking.id, {
      onSuccess: () => setRevoking(null),
      onError: (error) => toast.error(failureMessage(error, 'Could not revoke the invitation. Try again.')),
    })
  }

  return (
    <section aria-labelledby="pending-title" className="flex flex-col gap-2">
      <h2 id="pending-title" className="text-base font-semibold">
        Pending invitations
      </h2>
      {invitations.isPending ? (
        <Skeleton className="h-12" />
      ) : invitations.isError ? (
        <Notice
          tone="danger"
          action={
            <Button size="sm" onClick={() => void invitations.refetch()}>
              Try again
            </Button>
          }
        >
          {failureMessage(invitations.error, 'Could not load the invitations.')}
        </Notice>
      ) : invitations.data.length === 0 ? (
        <p className="text-muted-foreground">No pending invitations.</p>
      ) : (
        <ul className="rounded-md border bg-card">
          {invitations.data.map((invitation) => (
            <li key={invitation.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-3 py-2 last:border-b-0">
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <Mail aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{invitation.email}</span>
              </span>
              <Lozenge tone={roleTone(invitation.role)}>{roleLabel(invitation.role)}</Lozenge>
              <span className="text-xs text-muted-foreground">Sent {formatRelative(invitation.sentAt)}</span>
              {invitation.expired && <Lozenge tone="danger">Expired</Lozenge>}
              {canInvite(workspace.role, invitation.role) && (
                <span className="flex gap-2">
                  <Button size="sm" disabled={resend.isPending && resend.variables === invitation.id} onClick={() => again(invitation)}>
                    Resend{' '}
                    <span className="sr-only">to {invitation.email}</span>
                  </Button>
                  <Button size="sm" variant="subtle" onClick={() => setRevoking(invitation)}>
                    Revoke{' '}
                    <span className="sr-only">the invitation for {invitation.email}</span>
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={revoking !== null}
        title={`Revoke the invitation for ${revoking?.email ?? ''}?`}
        description="The link in their email stops working. You can invite them again later."
        confirmLabel="Revoke invitation"
        pending={revoke.isPending}
        onConfirm={confirmRevoke}
        onClose={() => setRevoking(null)}
      />
    </section>
  )
}
