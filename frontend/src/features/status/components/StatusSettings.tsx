import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import type { Workspace } from '@/features/workspace'
import { failureMessage } from '@/shared/api/failureMessage'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { StatusDot } from '@/shared/components/StatusDot'
import { Button } from '@/shared/ui/button'
import { useDeleteStatus, useMoveStatus } from '../hooks'
import { CATEGORIES, toneOf } from '../palette'
import { canManageStatuses } from '../permissions'
import type { MoveDirection, Status, StatusCategory } from '../schemas'
import { StatusFormDialog } from './StatusFormDialog'

/** What the form dialog is open for. */
type Form = { status?: Status; category: StatusCategory }

/** The statuses, one card per category; owners and admins add, edit, move and delete them, others only look. */
export function StatusSettings({ workspace, statuses }: { workspace: Workspace; statuses: Status[] }) {
  const move = useMoveStatus(workspace.id)
  const remove = useDeleteStatus(workspace.id)
  const [form, setForm] = useState<Form | null>(null)
  const [deleting, setDeleting] = useState<Status | null>(null)
  const manages = canManageStatuses(workspace.role)

  function confirmDelete() {
    if (deleting === null) return
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.success(`${deleting.name} was deleted.`)
        setDeleting(null)
      },
      onError: (error) => toast.error(failureMessage(error, 'Could not delete this status. Try again.')),
    })
  }

  return (
    <>
      {CATEGORIES.map(({ category, label }) => {
        const own = statuses.filter((status) => status.category === category)
        return (
          <section key={category} aria-labelledby={`category-${category}`} className="rounded-md border bg-card">
            <div className="flex min-h-12 items-center justify-between gap-2 px-3 py-2">
              <h2 id={`category-${category}`} className="text-base font-semibold">
                {label}
              </h2>
              {manages && (
                <Button size="sm" aria-label={`Add status to ${label}`} onClick={() => setForm({ category })}>
                  <Plus aria-hidden="true" /> Add status
                </Button>
              )}
            </div>
            <ul>
              {own.map((status, index) => {
                // Not `disabled` at the edge: the button that was just pressed would lose the keyboard focus.
                const mover = (direction: MoveDirection, edge: boolean) => ({
                  variant: 'subtle' as const,
                  size: 'icon-sm' as const,
                  className: 'aria-disabled:cursor-not-allowed aria-disabled:opacity-55',
                  title: direction === 'up' ? 'Move up' : 'Move down',
                  'aria-label': `Move ${status.name} ${direction}`,
                  'aria-disabled': edge,
                  onClick: () => {
                    if (edge) return
                    move.mutate(
                      { id: status.id, direction },
                      { onError: (error) => toast.error(failureMessage(error, 'Could not move this status. Try again.')) },
                    )
                  },
                })
                return (
                  <li key={status.id} className="flex min-h-10 items-center gap-3 border-t px-3 py-1">
                    <StatusDot tone={toneOf(status.color)} />
                    <span className="min-w-0 flex-1 truncate font-semibold">{status.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {status.issueCount} {status.issueCount === 1 ? 'issue' : 'issues'}
                    </span>
                    {manages && (
                      <span className="flex shrink-0 items-center gap-1 md:gap-2">
                        <Button {...mover('up', index === 0)}>
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button {...mover('down', index === own.length - 1)}>
                          <ArrowDown aria-hidden="true" />
                        </Button>
                        <Button
                          variant="subtle"
                          size="icon-sm"
                          title="Edit"
                          aria-label={`Edit ${status.name}`}
                          onClick={() => setForm({ status, category })}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button
                          variant="subtle"
                          size="icon-sm"
                          title={own.length === 1 ? 'Every category needs at least one status' : 'Delete'}
                          aria-label={`Delete ${status.name}`}
                          disabled={own.length === 1}
                          onClick={() => setDeleting(status)}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      {form !== null && (
        <StatusFormDialog
          workspaceId={workspace.id}
          status={form.status}
          startCategory={form.category}
          onClose={() => setForm(null)}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete status "${deleting?.name ?? ''}"?`}
        description="It is removed for everyone in the workspace. This cannot be undone."
        confirmLabel="Delete status"
        pending={remove.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
