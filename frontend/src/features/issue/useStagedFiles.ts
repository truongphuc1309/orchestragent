import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { messageOf } from '@/shared/api/errors'
import { attachmentFileProblem, MAX_PER_COMMENT, uploadErrorMessage } from './attachments'
import { useStagedAttachments } from './hooks'

/** A file in the comment box: uploading, uploaded (the server holds it, waiting for the comment), failed, or being removed. */
export interface StagedFile {
  key: number
  name: string
  size: number
  state: 'uploading' | 'done' | 'error' | 'removing'
  /** The server's ID of an uploaded file: what the comment names in {@code attachmentIds}. */
  id?: string
  error?: string
}

/**
 * The files a person adds to a comment they are writing. Each file is uploaded as soon as it is chosen, because
 * the comment must name files the server already holds. A file taken out again is deleted on the server; files left
 * behind by a form that is closed are not (the server deletes unused uploads after a day).
 */
export function useStagedFiles(workspaceId: string, issueId: string) {
  const server = useStagedAttachments(workspaceId, issueId)
  const [files, setFiles] = useState<StagedFile[]>([])
  const [problem, setProblem] = useState<string | null>(null)
  const nextKey = useRef(0)
  // Counted from here, not from state, so two choices in a row (before a re-render) still respect the limit.
  const counted = useRef(0)

  const change = (key: number, changes: Partial<StagedFile>) =>
    setFiles((current) => current.map((file) => (file.key === key ? { ...file, ...changes } : file)))

  const add = (chosen: File[]) => {
    setProblem(null)
    const problems: string[] = []
    for (const file of chosen) {
      const tooBig = attachmentFileProblem(file)
      if (tooBig !== null) {
        problems.push(tooBig)
        continue
      }
      if (counted.current >= MAX_PER_COMMENT) {
        problems.push(`A comment can have at most ${MAX_PER_COMMENT} files.`)
        break
      }
      counted.current += 1
      const key = nextKey.current++
      setFiles((current) => [...current, { key, name: file.name, size: file.size, state: 'uploading' }])
      void server.stage(file).then(
        (attachment) => change(key, { state: 'done', id: attachment.id }),
        (error: unknown) => {
          counted.current -= 1
          change(key, { state: 'error', error: uploadErrorMessage(error, file.name) })
        },
      )
    }
    setProblem(problems.length === 0 ? null : problems.join(' '))
  }

  const remove = (key: number) => {
    const file = files.find((candidate) => candidate.key === key)
    if (file === undefined || file.state === 'uploading' || file.state === 'removing') {
      return
    }
    if (file.id === undefined) {
      setFiles((current) => current.filter((candidate) => candidate.key !== key))
      return
    }
    change(key, { state: 'removing' })
    void server.discard(file.id).then(
      () => {
        counted.current -= 1
        setFiles((current) => current.filter((candidate) => candidate.key !== key))
      },
      (error: unknown) => {
        change(key, { state: 'done' })
        toast.error(messageOf(error, `Could not remove ${file.name}.`))
      },
    )
  }

  /** The comment was sent: its files now belong to it, so they are only forgotten here. */
  const reset = () => {
    counted.current = 0
    setFiles([])
    setProblem(null)
  }

  return {
    files,
    problem,
    add,
    remove,
    reset,
    /** True while a file is on its way: the comment must wait, or it would leave without it. */
    busy: files.some((file) => file.state === 'uploading' || file.state === 'removing'),
    /** The IDs of the uploaded files, for the comment. */
    ids: files.flatMap((file) => (file.state === 'done' && file.id !== undefined ? [file.id] : [])),
  }
}

export type StagedFiles = ReturnType<typeof useStagedFiles>
