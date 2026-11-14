import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { messageOf } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { useCreateStatus, useUpdateStatus } from '../hooks'
import {
  isLastOfCategory,
  MAX_STATUS_NAME,
  STATUS_CATEGORIES,
  STATUS_CATEGORY_LABEL,
  statusCategorySchema,
  statusFormSchema,
  type Status,
  type StatusChanges,
  type StatusForm,
} from '../schemas'
import { ColorPicker } from './ColorPicker'
import { StatusLozenge } from './StatusLozenge'

interface Props {
  workspaceId: string
  /** The status to edit, or null to add a new one. */
  status: Status | null
  /** Every status of the workspace: a category cannot be left empty. */
  statuses: readonly Status[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function StatusFormDialog({ workspaceId, status, statuses, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{status ? 'Edit status' : 'Add status'}</DialogTitle>
          <DialogDescription>
            The name and colour are yours to choose. The category tells the agents and the review what the status
            means.
          </DialogDescription>
        </DialogHeader>
        {/* The content unmounts when the dialog closes, so every opening starts from the status as it is now. */}
        <StatusFormView
          workspaceId={workspaceId}
          status={status}
          statuses={statuses}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function StatusFormView({
  workspaceId,
  status,
  statuses,
  onClose,
}: {
  workspaceId: string
  status: Status | null
  statuses: readonly Status[]
  onClose: () => void
}) {
  const create = useCreateStatus(workspaceId)
  const update = useUpdateStatus(workspaceId)
  const mutation = status ? update : create
  const form = useForm<StatusForm>({
    resolver: zodResolver(statusFormSchema),
    defaultValues: { name: status?.name ?? '', color: status?.color ?? 'gray', category: status?.category ?? 'todo' },
  })
  const nameError = form.formState.errors.name
  // Moving the last status of a category to another one would leave the category empty.
  const categoryLocked = status !== null && isLastOfCategory(statuses, status)
  const [name, color, category] = useWatch({ control: form.control, name: ['name', 'color', 'category'] })

  const done = (message: string) => {
    toast.success(message)
    onClose()
  }

  const submit = form.handleSubmit((values) => {
    if (status === null) {
      create.mutate(values, { onSuccess: (created) => done(`Status "${created.name}" was added`) })
      return
    }
    const changes: StatusChanges = {}
    if (values.name !== status.name) {
      changes.name = values.name
    }
    if (values.color !== status.color) {
      changes.color = values.color
    }
    if (values.category !== status.category) {
      changes.category = values.category
    }
    if (Object.keys(changes).length === 0) {
      onClose()
      return
    }
    update.mutate({ statusId: status.id, changes }, { onSuccess: () => done('Status saved') })
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="status-name">Name</Label>
        <Input
          id="status-name"
          autoComplete="off"
          autoFocus
          maxLength={MAX_STATUS_NAME}
          aria-invalid={nameError !== undefined}
          {...form.register('name', { onChange: () => mutation.reset() })}
        />
        {nameError && (
          <p role="alert" className="text-sm text-destructive">
            {nameError.message}
          </p>
        )}
      </div>

      <Controller
        control={form.control}
        name="color"
        render={({ field }) => <ColorPicker label="Colour" value={field.value} onChange={field.onChange} />}
      />

      <Controller
        control={form.control}
        name="category"
        render={({ field }) => (
          <div className="flex flex-col gap-1.5">
            <Label>Category</Label>
            <Select
              value={field.value}
              disabled={categoryLocked}
              onValueChange={(next) => {
                const parsed = statusCategorySchema.safeParse(next)
                if (parsed.success) {
                  field.onChange(parsed.data)
                }
              }}
            >
              <SelectTrigger aria-label="Category" className="w-full sm:w-60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_CATEGORIES.map((candidate) => (
                  <SelectItem key={candidate} value={candidate}>
                    {STATUS_CATEGORY_LABEL[candidate]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {categoryLocked && (
              <p className="text-sm text-muted-foreground">
                This is the only {STATUS_CATEGORY_LABEL[field.value]} status, and every category needs one.
              </p>
            )}
          </div>
        )}
      />

      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        Preview
        <StatusLozenge status={{ id: status?.id ?? 'preview', name: name.trim() || 'Status', color, category }} />
      </div>

      {mutation.error && (
        <p role="alert" className="text-sm text-destructive">
          {messageOf(mutation.error, 'Could not save the status. Please try again.')}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : status ? 'Save' : 'Add status'}
        </Button>
      </DialogFooter>
    </form>
  )
}
