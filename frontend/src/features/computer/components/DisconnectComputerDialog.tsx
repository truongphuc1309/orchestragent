import { toast } from 'sonner'
import { ApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { useDisconnectMachine } from '../hooks'
import type { Machine } from '../schemas'

/** Confirms a disconnect, naming the computer (UI-SPEC 6.11). Open while `machine` is set. */
export function DisconnectComputerDialog({ machine, onClose }: { machine: Machine | null; onClose: () => void }) {
  const disconnect = useDisconnectMachine()

  const close = () => {
    disconnect.reset()
    onClose()
  }

  return (
    <Dialog open={machine !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        {machine !== null && (
          <>
            <DialogHeader>
              <DialogTitle>Disconnect {machine.hostname}?</DialogTitle>
              <DialogDescription>
                It stops picking up work until you run orchestragent login on it again.
              </DialogDescription>
            </DialogHeader>
            {disconnect.isError && (
              <DialogBody>
                <Notice tone="danger">
                  {disconnect.error instanceof ApiError && disconnect.error.retryable
                    ? 'Orchestragent is temporarily unavailable. Try again in a moment.'
                    : 'Could not disconnect this computer. Try again.'}
                </Notice>
              </DialogBody>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button>Cancel</Button>
              </DialogClose>
              <Button
                variant="danger"
                loading={disconnect.isPending}
                onClick={() =>
                  disconnect.mutate(machine.id, {
                    onSuccess: () => {
                      toast.success(`${machine.hostname} is disconnected.`)
                      close()
                    },
                  })
                }
              >
                Disconnect
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
