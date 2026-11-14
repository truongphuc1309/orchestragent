import { Paperclip } from 'lucide-react'
import { useRef, type ChangeEvent } from 'react'
import { toast } from 'sonner'
import { formatBytes } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { attachmentFileProblem, MAX_FILE_BYTES, MAX_PER_ISSUE, uploadErrorMessage } from '../attachments'
import { useAttachments, useUploadAttachment } from '../hooks'
import { AttachmentList } from './AttachmentList'

/** The files attached to the issue itself, with a button to add more. Files of comments show under their comments. */
export function IssueAttachments({ workspaceId, issueId }: { workspaceId: string; issueId: string }) {
  const attachments = useAttachments(workspaceId, issueId)
  const upload = useUploadAttachment(workspaceId, issueId)
  const input = useRef<HTMLInputElement>(null)

  const onChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? [])
    // Cleared, so choosing the same file again (after an error) is a change too.
    event.target.value = ''
    let room = MAX_PER_ISSUE - (attachments.data?.length ?? 0)
    for (const file of chosen) {
      const problem = attachmentFileProblem(file)
      if (problem !== null) {
        toast.error(problem)
      } else if (room <= 0) {
        toast.error(`An issue can have at most ${MAX_PER_ISSUE} files.`)
        break
      } else {
        room -= 1
        upload.mutate(file, { onError: (error) => toast.error(uploadErrorMessage(error, file.name)) })
      }
    }
  }

  return (
    <section aria-labelledby="attachments-heading" className="flex flex-col gap-2">
      <div className="flex items-center gap-3 px-2">
        <h2 id="attachments-heading" className="text-base font-semibold">
          Attachments
        </h2>
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <Paperclip />
          Add attachment
        </Button>
        <span id="issue-files-hint" className="text-xs text-muted-foreground">
          Up to {formatBytes(MAX_FILE_BYTES)} each.
        </span>
        {/* The button opens this input; it is not reachable on its own. */}
        <input
          ref={input}
          type="file"
          multiple
          aria-label="Files to attach to the issue"
          aria-describedby="issue-files-hint"
          tabIndex={-1}
          className="sr-only"
          onChange={onChosen}
        />
      </div>
      <div className="px-2">
        {attachments.isPending && (
          <div aria-busy="true">
            <Skeleton className="h-5 w-64" />
            <span className="sr-only">Loading attachments…</span>
          </div>
        )}
        {attachments.isError && (
          <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
            Could not load the attachments.
            <Button variant="secondary" size="sm" onClick={() => void attachments.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {attachments.isSuccess &&
          (attachments.data.length === 0 ? (
            <p className="m-0 text-sm text-muted-foreground">No attachments yet.</p>
          ) : (
            <AttachmentList issueId={issueId} attachments={attachments.data} label="Attachments of the issue" />
          ))}
      </div>
    </section>
  )
}
