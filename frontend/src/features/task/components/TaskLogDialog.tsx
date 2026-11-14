import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { TRIGGER_LABEL, type Task } from '../schemas'
import { TaskLog } from './TaskLog'
import { TaskStatusLozenge } from './TaskStatusLozenge'

interface Props {
  workspaceId: string
  /** The run whose log is shown; the dialog is closed while this is null. */
  task: Task | null
  /** Which run of the issue this is in time order: 1 for the first, 2 for the next, and so on. */
  number: number
  onClose: () => void
}

/**
 * The log of one run in a popup. The log is only loaded while the dialog is open, and follows the run live while it
 * is going on.
 */
export function TaskLogDialog({ workspaceId, task, number, onClose }: Props) {
  return (
    <Dialog open={task !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        {task !== null && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                Log of run {number}
                <TaskStatusLozenge status={task.status} />
              </DialogTitle>
              <DialogDescription>
                {TRIGGER_LABEL[task.trigger]} · {task.agentName}
                {task.runtime && ` on ${task.runtime.deviceName}`}
              </DialogDescription>
            </DialogHeader>
            <TaskLog workspaceId={workspaceId} task={task} number={number} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
