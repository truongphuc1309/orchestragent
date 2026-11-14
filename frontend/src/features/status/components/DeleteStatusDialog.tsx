import { useState } from 'react'
import { toast } from 'sonner'
import { messageOf } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { useDeleteStatus } from '../hooks'
import type { Status } from '../schemas'
import { StatusDot } from './StatusDot'

interface Props {
  workspaceId: string
  /** The status to delete; the dialog is closed while it is null. */
  status: Status | null
  /** Every status of the workspace: the issues of the deleted one go to another of them. */
  statuses: readonly Status[]
  onClose: () => void
}

/**
 * Asks before a status goes. When it holds issues, they must go somewhere: the person picks the status they move
 * to (the server insists on it) and there is no default, so nobody moves issues by accident.
 */
export function DeleteStatusDialog({ workspaceId, status, statuses, onClose }: Props) {
  return (
    <Dialog open={status !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {status && <DeleteStatusView workspaceId={workspaceId} status={status} statuses={statuses} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function DeleteStatusView({
  workspaceId,
  status,
  statuses,
  onClose,
}: {
  workspaceId: string
  status: Status
  statuses: readonly Status[]
  onClose: () => void
}) {
  const remove = useDeleteStatus(workspaceId)
  const [moveTo, setMoveTo] = useState('')
  const others = statuses.filter((candidate) => candidate.id !== status.id)
  const inUse = status.issueCount > 0

  const confirm = () =>
    remove.mutate(
      { statusId: status.id, moveTo: inUse ? moveTo : null },
      {
        onSuccess: () => {
          toast.success(`Status "${status.name}" was deleted`)
          onClose()
        },
        onError: (error) => {
          onClose()
          toast.error(messageOf(error, 'Could not delete the status.'))
        },
      },
    )

  return (
    <>
      <DialogHeader>
        <DialogTitle>Delete {status.name}?</DialogTitle>
        <DialogDescription>
          {inUse
            ? `${status.issueCount} ${status.issueCount === 1 ? 'issue is' : 'issues are'} in this status. Choose where to move ${status.issueCount === 1 ? 'it' : 'them'}. This cannot be undone.`
            : 'No issue is in this status. This cannot be undone.'}
        </DialogDescription>
      </DialogHeader>
      {inUse && (
        <div className="flex flex-col gap-1.5">
          <Label>Move issues to</Label>
          <Select value={moveTo === '' ? undefined : moveTo} onValueChange={setMoveTo}>
            <SelectTrigger aria-label="Move issues to" className="w-full sm:w-72">
              <SelectValue placeholder="Choose a status" />
            </SelectTrigger>
            <SelectContent>
              {others.map((other) => (
                <SelectItem key={other.id} value={other.id}>
                  <StatusDot color={other.color} />
                  {other.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="destructive" disabled={remove.isPending || (inUse && moveTo === '')} onClick={confirm}>
          Delete
        </Button>
      </DialogFooter>
    </>
  )
}
