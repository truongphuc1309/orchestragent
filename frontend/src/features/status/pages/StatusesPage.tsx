import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { canManageStatuses } from '@/features/workspace/permissions'
import { useWorkspace } from '@/features/workspace/workspaceContext'
import { messageOf } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { DeleteStatusDialog } from '../components/DeleteStatusDialog'
import { StatusFormDialog } from '../components/StatusFormDialog'
import { StatusLozenge } from '../components/StatusLozenge'
import { useReorderStatuses, useStatuses } from '../hooks'
import { isLastOfCategory, STATUS_CATEGORY_LABEL, type Status } from '../schemas'

/** What a category means to the agents and to the review gate, in the words shown on this page. */
const CATEGORY_MEANING = [
  { category: 'todo', text: 'New issues start in the first To do status, and an issue sent back from review returns to it.' },
  { category: 'in_progress', text: 'An issue moves to the first In progress status when an agent starts working on it.' },
  { category: 'done', text: 'An issue moves to the first Done status when its review is approved.' },
] as const

/**
 * Settings → Statuses: the columns of the board. Every workspace has its own; anyone can look at them, admins and
 * owners add, edit, order and delete them. The category of a status (not its name) is what the agents use.
 */
export function StatusesPage() {
  const workspace = useWorkspace()
  const statuses = useStatuses(workspace.id)
  const reorder = useReorderStatuses(workspace.id)
  const [editing, setEditing] = useState<Status | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Status | null>(null)
  const canManage = canManageStatuses(workspace.role)
  const list = statuses.data ?? []

  const moveBy = (index: number, offset: -1 | 1) => {
    const ids = list.map((status) => status.id)
    const target = index + offset
    const moved = ids[index]
    const swapped = ids[target]
    if (moved === undefined || swapped === undefined) {
      return
    }
    ids[index] = swapped
    ids[target] = moved
    reorder.mutate(ids, { onError: (error) => toast.error(messageOf(error, 'Could not change the order.')) })
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-2xl leading-7 font-medium">Statuses</h1>
          <p className="text-muted-foreground">
            The columns of the board in {workspace.name}. Name them and colour them as your team works; the order here
            is the order of the board.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setEditing('new')}>
            <Plus />
            Add status
          </Button>
        )}
      </div>

      <section aria-labelledby="categories-heading" className="flex flex-col gap-2">
        <h2 id="categories-heading" className="text-base font-semibold">
          Categories
        </h2>
        <p className="text-sm text-muted-foreground">
          Each status belongs to one category, and the workspace always has at least one status of each. Agents and
          the review use the category, whatever the status is called.
        </p>
        <dl className="m-0 flex flex-col gap-1 text-sm">
          {CATEGORY_MEANING.map((item) => (
            <div key={item.category} className="flex gap-2">
              <dt className="w-24 shrink-0 font-medium">{STATUS_CATEGORY_LABEL[item.category]}</dt>
              <dd className="m-0 text-muted-foreground">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="statuses-heading" className="flex flex-col gap-3">
        <h2 id="statuses-heading" className="text-base font-semibold">
          Statuses in board order
        </h2>
        {statuses.isPending ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <span className="sr-only">Loading statuses…</span>
          </div>
        ) : statuses.isError ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
            Could not load the statuses.
            <Button variant="secondary" size="sm" onClick={() => void statuses.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <ul className="divide-y rounded-md border" aria-label="Statuses">
            {list.map((status, index) => {
              const last = isLastOfCategory(list, status)
              return (
                <li key={status.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex">
                      <StatusLozenge status={status} />
                    </span>
                    {canManage && last && (
                      <span className="text-xs text-muted-foreground">
                        The only {STATUS_CATEGORY_LABEL[status.category]} status: it cannot be deleted.
                      </span>
                    )}
                  </div>
                  <span className="w-28 shrink-0 text-sm text-muted-foreground">
                    {STATUS_CATEGORY_LABEL[status.category]}
                  </span>
                  <span className="w-20 shrink-0 text-right text-sm text-muted-foreground">
                    {status.issueCount} {status.issueCount === 1 ? 'issue' : 'issues'}
                  </span>
                  {canManage && (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Move ${status.name} up`}
                        disabled={index === 0 || reorder.isPending}
                        onClick={() => moveBy(index, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Move ${status.name} down`}
                        disabled={index === list.length - 1 || reorder.isPending}
                        onClick={() => moveBy(index, 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${status.name}`} onClick={() => setEditing(status)}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${status.name}`}
                        title={last ? 'Every category needs at least one status' : undefined}
                        disabled={last}
                        className="text-destructive"
                        onClick={() => setDeleting(status)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {!canManage && (
          <p className="text-sm text-muted-foreground">Only admins and owners can change the statuses.</p>
        )}
      </section>

      <StatusFormDialog
        workspaceId={workspace.id}
        status={editing === 'new' ? null : editing}
        statuses={list}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <DeleteStatusDialog
        workspaceId={workspace.id}
        status={deleting}
        statuses={list}
        onClose={() => setDeleting(null)}
      />
    </div>
  )
}
