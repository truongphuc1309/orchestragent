import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { useLeaveWorkspace } from '../hooks'
import { failureMessage } from '../messages'
import type { Workspace } from '../schemas'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'

/**
 * "Leave workspace" at the bottom of the members page. The last owner sees why they cannot, and the button stays
 * disabled (the server refuses it too). After leaving, the app lands on the next workspace or on onboarding.
 */
export function LeaveWorkspaceCard({ workspace, lastOwner }: { workspace: Workspace; lastOwner: boolean }) {
  const leave = useLeaveWorkspace(workspace.id)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  function confirm() {
    leave.mutate(undefined, {
      onSuccess: () => {
        toast.success(`You left ${workspace.name}.`)
        void navigate('/', { replace: true })
      },
      onError: (error) => toast.error(failureMessage(error, 'Could not leave the workspace. Try again.')),
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-md border bg-card p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-semibold">Leave workspace</span>
        <span className="text-xs text-muted-foreground">
          You lose access to {workspace.name} at once. You can come back only with a new invitation.
        </span>
      </div>
      <Button onClick={() => setOpen(true)}>
        <LogOut aria-hidden="true" />
        Leave workspace
      </Button>
      <ConfirmDialog
        open={open}
        title={`Leave ${workspace.name}?`}
        description={`You lose access to ${workspace.name} at once, and your machines stop taking runs for it. You can come back only with a new invitation. Your issues, comments and agents stay in the workspace.`}
        notice={
          lastOwner ? (
            <Notice tone="warning">
              You are the only owner of {workspace.name}. Make another member an owner first, then leave.
            </Notice>
          ) : undefined
        }
        confirmLabel="Leave workspace"
        pending={leave.isPending}
        disabled={lastOwner}
        onConfirm={confirm}
        onClose={() => setOpen(false)}
      />
    </div>
  )
}
