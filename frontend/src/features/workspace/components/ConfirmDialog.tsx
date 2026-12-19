import type { ReactNode } from 'react'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'

/**
 * A question before something that cannot be undone (remove a member, revoke an invitation, leave). Open while
 * `open`; Cancel and Escape close it, unless the action is running.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  notice,
  confirmLabel,
  pending = false,
  disabled = false,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description: string
  /** A warning or an error under the text. */
  notice?: ReactNode
  confirmLabel: string
  pending?: boolean
  disabled?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          <DialogDescription>{description}</DialogDescription>
          {notice}
        </DialogBody>
        <DialogFooter>
          <Button disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" loading={pending} disabled={disabled} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
