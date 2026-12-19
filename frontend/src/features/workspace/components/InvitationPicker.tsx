import { Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { Notice } from '@/shared/components/Notice'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { useAcceptInvitation } from '../hooks'
import { failureMessage } from '../messages'
import { roleLabel } from '../permissions'
import type { InvitationPage, Workspace } from '../schemas'
import { WorkspaceAvatar } from './WorkspaceAvatar'

function joinLabel(names: string[]): string {
  if (names.length === 0) return 'Select a workspace to join'
  return names.length === 1 ? `Join ${names[0]}` : `Join ${names.length} workspaces`
}

/**
 * The invitations of a person without a workspace (onboarding): pick one or several and join them at once, or go on to
 * create a workspace. The first one is picked to start with.
 */
export function InvitationPicker({
  invitations,
  onJoined,
  onCreate,
}: {
  invitations: InvitationPage[]
  onJoined: (workspaces: Workspace[]) => void
  onCreate: () => void
}) {
  const accept = useAcceptInvitation()
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(invitations.slice(0, 1).map((i) => i.id)))
  const [failed, setFailed] = useState<string | null>(null)
  const [joining, setJoining] = useState(false)
  const chosen = invitations.filter((invitation) => picked.has(invitation.id))

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function join() {
    if (chosen.length === 0) return
    setJoining(true)
    setFailed(null)
    const joined: Workspace[] = []
    const refused: string[] = []
    let lastError: unknown = null
    // One after the other: each answer changes the cached workspace list.
    for (const invitation of chosen) {
      try {
        joined.push(await accept.mutateAsync(invitation.id))
      } catch (error) {
        refused.push(invitation.workspaceName)
        lastError = error
      }
    }
    setJoining(false)
    if (refused.length > 0) {
      setFailed(`Could not join ${refused.join(', ')}. ${failureMessage(lastError, 'Try again.')}`)
      setPicked(new Set(chosen.filter((invitation) => refused.includes(invitation.workspaceName)).map((i) => i.id)))
    }
    if (joined.length > 0 && refused.length === 0) onJoined(joined)
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2" aria-label="Invitations">
        {invitations.map((invitation) => {
          const on = picked.has(invitation.id)
          const members = invitation.memberCount === 1 ? '1 member' : `${invitation.memberCount} members`
          return (
            <li key={invitation.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(invitation.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-md border bg-card p-3 text-left outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
                  on && 'border-primary bg-selected hover:bg-selected',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded-sm border',
                    on && 'border-primary bg-primary text-primary-foreground',
                  )}
                >
                  {on && <Check className="size-3" />}
                </span>
                <WorkspaceAvatar name={invitation.workspaceName} imageUrl={invitation.workspaceAvatarUrl} size={32} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{invitation.workspaceName}</span>
                  <span className="text-xs text-muted-foreground">
                    Invited by {invitation.inviterName} as {roleLabel(invitation.role)}. {members}.
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {failed !== null && <Notice tone="danger">{failed}</Notice>}
      <Button
        variant="primary"
        disabled={chosen.length === 0}
        loading={joining}
        onClick={() => void join()}
      >
        {joinLabel(chosen.map((invitation) => invitation.workspaceName))}
      </Button>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button onClick={onCreate}>
        <Plus aria-hidden="true" />
        Create a new workspace
      </Button>
    </div>
  )
}
