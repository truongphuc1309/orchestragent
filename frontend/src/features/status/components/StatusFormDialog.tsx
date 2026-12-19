import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { isApiError } from '@/shared/api/errors'
import { failureMessage } from '@/shared/api/failureMessage'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { useCreateStatus, useEditStatus } from '../hooks'
import { CATEGORIES, NAME_MAX_LENGTH } from '../palette'
import { statusCategorySchema, type Status, type StatusCategory } from '../schemas'
import { ColorPicker } from './ColorPicker'

/** The fields; mounted with the open dialog, so every opening starts fresh. Without `status` it creates one. */
function StatusForm({
  workspaceId,
  status,
  startCategory,
  onClose,
}: {
  workspaceId: string
  status?: Status
  startCategory: StatusCategory
  onClose: () => void
}) {
  const create = useCreateStatus(workspaceId)
  const edit = useEditStatus(workspaceId, status?.id ?? '')
  const sending = status === undefined ? create : edit
  const [name, setName] = useState(status?.name ?? '')
  const [color, setColor] = useState(status?.color ?? 'grey')
  const [category, setCategory] = useState(status?.category ?? startCategory)
  const [tried, setTried] = useState(false)

  const { error } = sending
  const nameRefused = isApiError(error, 409, 'status.name_taken') || isApiError(error, 400, 'status.invalid_name')
  const lastInCategory = isApiError(error, 409, 'status.last_in_category')
  const nameMessage = tried && name.trim() === '' ? 'Name is required.' : nameRefused ? error.detail : null
  const categoryMessage = lastInCategory ? error.detail : null
  const otherError = error !== null && !nameRefused && !lastInCategory ? error : null

  function submit(event: FormEvent) {
    event.preventDefault()
    setTried(true)
    if (name.trim() === '') return
    const values = { name: name.trim(), color, category }
    sending.mutate(values, {
      onSuccess: () => {
        toast.success(status === undefined ? `${values.name} was added.` : 'Status saved.')
        onClose()
      },
    })
  }

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="status-name">Name</Label>
          <Input
            id="status-name"
            value={name}
            maxLength={NAME_MAX_LENGTH}
            aria-invalid={nameMessage !== null}
            aria-describedby={nameMessage !== null ? 'status-name-error' : undefined}
            onChange={(event) => {
              setName(event.target.value)
              if (nameRefused) sending.reset()
            }}
          />
          {nameMessage !== null && (
            <p id="status-name-error" className="text-xs text-danger">
              {nameMessage}
            </p>
          )}
        </div>
        <ColorPicker value={color} onChange={setColor} />
        <div className="flex flex-col gap-1">
          <Label htmlFor="status-category">Category</Label>
          <Select
            value={category}
            onValueChange={(next) => {
              setCategory(statusCategorySchema.parse(next))
              if (lastInCategory) sending.reset()
            }}
          >
            <SelectTrigger
              id="status-category"
              aria-invalid={categoryMessage !== null}
              aria-describedby={categoryMessage !== null ? 'status-category-error' : undefined}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((entry) => (
                <SelectItem key={entry.category} value={entry.category}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {categoryMessage !== null && (
            <p id="status-category-error" className="text-xs text-danger">
              {categoryMessage}
            </p>
          )}
        </div>
        {otherError !== null && (
          <Notice tone="danger">{failureMessage(otherError, 'Could not save the status. Try again.')}</Notice>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={sending.isPending}>
          {status === undefined ? 'Add status' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** "Add status" in `startCategory`, or "Edit status" when `status` is given. Open as long as it is mounted. */
export function StatusFormDialog(props: {
  workspaceId: string
  status?: Status
  startCategory: StatusCategory
  onClose: () => void
}) {
  return (
    <Dialog open onOpenChange={(next) => !next && props.onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{props.status === undefined ? 'Add status' : 'Edit status'}</DialogTitle>
        </DialogHeader>
        <StatusForm {...props} />
      </DialogContent>
    </Dialog>
  )
}
