import { Trash, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { Button } from '@/shared/ui/button'

/** Deleting an account is designed but not built (BACKLOG.md, "Delete account"): the button is there and disabled. */
export function DeleteAccountSection() {
  const id = useId()
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-3 rounded-md border border-danger bg-card p-4"
    >
      <div className="flex items-start gap-2 rounded-md bg-danger-subtle px-3 py-2 text-danger">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <h2 id={`${id}-title`} className="font-semibold">
          Dangerous Section
        </h2>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">Delete Account</span>
          <span className="text-xs text-muted-foreground">
            Permanently deletes your account and all your data. This cannot be undone.
          </span>
          <span id={`${id}-why`} className="text-xs text-muted-foreground">
            Not available yet.
          </span>
        </div>
        <Button variant="danger" disabled aria-describedby={`${id}-why`}>
          <Trash aria-hidden="true" />
          Delete Account
        </Button>
      </div>
    </section>
  )
}
