import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { useAgents } from '@/features/agent/hooks'
import { messageOf } from '@/shared/api/errors'
import { MarkdownEditor } from '@/shared/components/MarkdownEditor'
import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { useAddComment } from '../hooks'
import { useStagedFiles } from '../useStagedFiles'
import { AttachmentPicker } from './AttachmentPicker'
import { commentFormSchema, type CommentForm as CommentFormValues } from '../schemas'

/**
 * The box at the bottom of the timeline; comments are markdown. Ctrl or Cmd + Enter sends. Typing "@" offers the
 * workspace's agents: a comment that mentions an agent starts it, even when the issue is not assigned to it.
 */
export function CommentFormView({ workspaceId, issueId }: { workspaceId: string; issueId: string }) {
  const add = useAddComment(workspaceId, issueId)
  const agents = useAgents(workspaceId)
  const agentNames = agents.data?.map((agent) => agent.name)
  const staged = useStagedFiles(workspaceId, issueId)
  const form = useForm<CommentFormValues>({ resolver: zodResolver(commentFormSchema), defaultValues: { body: '' } })
  const error = form.formState.errors.body

  // A file still uploading would be left out of the comment, so nothing is sent until the uploads are done.
  const submit = form.handleSubmit(({ body }) => {
    if (staged.busy) {
      return
    }
    add.mutate(
      { body, attachmentIds: staged.ids },
      {
        onSuccess: () => {
          form.reset({ body: '' })
          staged.reset()
        },
      },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <Label htmlFor="comment-body">Add a comment</Label>
      <Controller
        control={form.control}
        name="body"
        render={({ field }) => (
          <MarkdownEditor
            id="comment-body"
            rows={3}
            aria-invalid={error !== undefined}
            placeholder="Write a comment… Type @ to call an agent"
            mentionNames={agentNames}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            onSubmit={() => void submit()}
          />
        )}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
      {add.error && (
        <p role="alert" className="text-sm text-destructive">
          {messageOf(add.error, 'Could not send the comment. Please try again.')}
        </p>
      )}
      <AttachmentPicker staged={staged} />
      <div>
        <Button type="submit" disabled={add.isPending || staged.busy}>
          {add.isPending ? 'Sending…' : 'Comment'}
        </Button>
      </div>
    </form>
  )
}
