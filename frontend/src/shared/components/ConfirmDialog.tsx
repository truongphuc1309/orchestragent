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
 * A question before something that cannot be undone (remove a member, leave, delete a status). Open while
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
  returnFocusTo,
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
  /** Where the keyboard focus goes when it closes; needed when it was opened from a menu, which is gone by then. */
  returnFocusTo?: () => HTMLElement | undefined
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
      <DialogContent
        onCloseAutoFocus={(event) => {
          const target = returnFocusTo?.()
          if (target === undefined) return
          event.preventDefault()
          target.focus()
        }}
      >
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
