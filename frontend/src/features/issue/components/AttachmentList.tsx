import { Paperclip, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useMe } from '@/features/auth/hooks'
import { useWorkspace } from '@/features/workspace/workspaceContext'
import { messageOf } from '@/shared/api/errors'
import { ConfirmDialog } from '@/shared/layout/ConfirmDialog'
import { formatBytes, formatDateTime } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { useDeleteAttachment } from '../hooks'
import { canDeleteAttachment } from '../permissions'
import type { Attachment } from '../schemas'

/**
 * The files of an issue or of one comment. A name is a plain link to the file's address: the browser downloads it
 * with the session cookie (the server answers with a download, never a page). The delete button is shown only to
 * people who may delete the file (see {@link canDeleteAttachment}); the server checks again.
 */
export function AttachmentList({
  issueId,
  attachments,
  label = 'Attachments',
}: {
  issueId: string
  attachments: readonly Attachment[]
  label?: string
}) {
  const workspace = useWorkspace()
  const me = useMe()
  const remove = useDeleteAttachment(workspace.id, issueId)
  const [deleting, setDeleting] = useState<Attachment | null>(null)

  if (attachments.length === 0) {
    return null
  }
  return (
    <>
      <ul aria-label={label} className="m-0 flex list-none flex-col gap-1 p-0">
        {attachments.map((attachment) => {
          const mayDelete = canDeleteAttachment(
            workspace.role,
            attachment.uploader.type === 'member' && attachment.uploader.id === me.data?.id,
          )
          return (
            <li key={attachment.id} className="flex items-center gap-2 text-sm">
              <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <a href={attachment.url} className="min-w-0 truncate font-medium">
                {attachment.fileName}
              </a>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatBytes(attachment.sizeBytes)} · {attachment.uploader.name} ·{' '}
                <time dateTime={attachment.createdAt}>{formatDateTime(attachment.createdAt)}</time>
              </span>
              {mayDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${attachment.fileName}`}
                  onClick={() => setDeleting(attachment)}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
          }
        }}
        title={`Delete ${deleting?.fileName ?? 'the file'}?`}
        description="The file is removed for everyone. This cannot be undone."
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        onConfirm={() => {
          if (deleting === null) {
            return
          }
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.fileName} was deleted`)
              setDeleting(null)
            },
            onError: (error) => {
              setDeleting(null)
              toast.error(messageOf(error, 'Could not delete the file.'))
            },
          })
        }}
      />
    </>
  )
}
