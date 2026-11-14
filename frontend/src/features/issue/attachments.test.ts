import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api/errors'
import { attachment, attachmentId, comment, issueId } from '@/test/fixtures'
import { attachmentFileProblem, MAX_FILE_BYTES, uploadErrorMessage } from './attachments'
import { attachmentSchema, commentSchema } from './schemas'

function fileOfSize(size: number, name = 'report.pdf'): File {
  return new File([new Uint8Array(size)], name)
}

describe('attachmentFileProblem', () => {
  it('accepts a file of the limit size and refuses one byte more', () => {
    expect(attachmentFileProblem(fileOfSize(MAX_FILE_BYTES))).toBeNull()
    expect(attachmentFileProblem(fileOfSize(MAX_FILE_BYTES + 1, 'big.zip'))).toBe('big.zip is larger than 10 MB.')
  })

  it('refuses an empty file', () => {
    expect(attachmentFileProblem(fileOfSize(0, 'empty.txt'))).toBe('empty.txt is empty.')
  })
})

describe('uploadErrorMessage', () => {
  it.each([
    ['the servlet limit', new ApiError(413, 'The file is too large.', { code: 'upload.too_large' })],
    ['the domain limit', new ApiError(400, 'Too big', { code: 'attachment.too_large' })],
  ])('names the limit for %s', (_name, error) => {
    expect(uploadErrorMessage(error, 'a.zip')).toBe('a.zip is larger than 10 MB.')
  })

  it('says when the storage is down', () => {
    expect(uploadErrorMessage(new ApiError(503, 'x', { code: 'storage.unavailable' }), 'a.zip')).toMatch(/not available/)
  })

  it('shows the server explanation for other API errors and a plain sentence otherwise', () => {
    expect(uploadErrorMessage(new ApiError(400, 'The file name is not valid.', { code: 'attachment.invalid_name' }), 'a')).toBe(
      'The file name is not valid.',
    )
    expect(uploadErrorMessage(new Error('boom'), 'a.zip')).toBe('Could not upload a.zip.')
  })
})

describe('attachmentSchema', () => {
  const valid = attachment({ id: attachmentId(1), fileName: 'notes.md' })

  it('parses what the server sends', () => {
    expect(attachmentSchema.parse(valid)).toEqual(valid)
  })

  it('refuses a download address that leaves the API', () => {
    for (const url of ['https://evil.example/x', 'javascript:alert(1)', '//evil.example/x']) {
      expect(attachmentSchema.safeParse({ ...valid, url }).success).toBe(false)
    }
  })

  it('refuses a negative size and a missing uploader', () => {
    expect(attachmentSchema.safeParse({ ...valid, sizeBytes: -1 }).success).toBe(false)
    expect(attachmentSchema.safeParse({ ...valid, uploader: undefined }).success).toBe(false)
  })

  it('accepts an agent as uploader', () => {
    const agent = { ...valid, uploader: { type: 'agent', id: issueId(1), name: 'Builder', avatarUrl: null } }
    expect(attachmentSchema.safeParse(agent).success).toBe(true)
  })

  it('is part of every comment, and a comment without the list is refused', () => {
    const withFile = comment({ id: issueId(2), issueId: issueId(7), body: 'See file', attachments: [valid] })
    expect(commentSchema.parse(withFile).attachments).toEqual([valid])
    const { attachments: _removed, ...without } = withFile
    expect(commentSchema.safeParse(without).success).toBe(false)
  })
})
