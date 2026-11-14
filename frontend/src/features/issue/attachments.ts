import { ApiError, messageOf } from '@/shared/api/errors'
import { formatBytes } from '@/shared/lib/format'

/** The limits of the server (Attachment in the issue context), checked here too so a person is told before an upload. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_PER_COMMENT = 10
export const MAX_PER_ISSUE = 100

/** Why a file cannot be attached, or null when it can. Only the size can be known here. */
export function attachmentFileProblem(file: File): string | null {
  if (file.size === 0) {
    return `${file.name} is empty.`
  }
  if (file.size > MAX_FILE_BYTES) {
    return `${file.name} is larger than ${formatBytes(MAX_FILE_BYTES)}.`
  }
  return null
}

/** A message for a failed upload: the server's size answers are replaced by the limit, other API errors speak for themselves. */
export function uploadErrorMessage(error: unknown, fileName: string): string {
  if (error instanceof ApiError) {
    if (error.status === 413 || error.code === 'upload.too_large' || error.code === 'attachment.too_large') {
      return `${fileName} is larger than ${formatBytes(MAX_FILE_BYTES)}.`
    }
    if (error.status === 503) {
      return 'File storage is not available. Please try again later.'
    }
  }
  return messageOf(error, `Could not upload ${fileName}.`)
}
