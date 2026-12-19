import { Info } from 'lucide-react'
import { useMe } from '@/features/auth'
import {
  canManageInvitations,
  InviteForm,
  LeaveWorkspaceCard,
  MembersTable,
  PendingInvitations,
  useCurrentWorkspace,
  useMembers,
} from '@/features/workspace'
import { ApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** Settings > Members: the members and their roles; invitations for owners and admins; leaving for everyone. */
export function MembersPage() {
  const workspace = useCurrentWorkspace()
  const me = useMe()
  const members = useMembers(workspace.id)
  const manages = canManageInvitations(workspace.role)

  let content
  if (members.isPending || me.data === undefined) {
    content = (
      <div role="status" aria-label="Loading the members" className="flex flex-col gap-2">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    )
  } else if (members.isError) {
    content = (
      <Notice
        tone="danger"
        action={
          <Button size="sm" onClick={() => void members.refetch()}>
            Try again
          </Button>
        }
      >
        {members.error instanceof ApiError && members.error.retryable
          ? 'Orchestragent is temporarily unavailable. Try again in a moment.'
          : 'Could not load the members.'}
      </Notice>
    )
  } else {
    const owners = members.data.filter((member) => member.role === 'owner').length
    content = (
      <>
        <MembersTable workspace={workspace} members={members.data} meId={me.data.id} />
        {manages ? (
          <>
            <InviteForm workspace={workspace} members={members.data} />
            <PendingInvitations workspace={workspace} />
          </>
        ) : (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Info aria-hidden="true" className="size-4 shrink-0" />
            Only owners and admins can invite people, change roles and remove members.
          </p>
        )}
        <LeaveWorkspaceCard workspace={workspace} lastOwner={workspace.role === 'owner' && owners === 1} />
      </>
    )
  }

  return (
    <>
      <h1 className="text-2xl leading-7 font-semibold">Members</h1>
      {content}
    </>
  )
}
