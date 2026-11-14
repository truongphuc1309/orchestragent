import { QueryClient } from '@tanstack/react-query'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { applyWorkspaceEvent } from '@/features/workspace/useWorkspaceEvents'
import {
  ACM_PROJECT,
  ACME,
  ADA,
  attachment,
  attachmentId,
  comment,
  IN_PROGRESS,
  issue,
  issueId,
  member,
  MIA,
  statusRef,
} from '@/test/fixtures'
import { fakeServer, json, noContent, problem, type RecordedRequest } from '@/test/fakeServer'
import { renderRoutes } from '@/test/render'
import { issueKeys } from '../hooks'
import type { Attachment, Comment, Issue } from '../schemas'

const BASE = `/api/workspaces/${ACME.id}/issues`
const ISSUE: Issue = issue({ id: issueId(7), number: 7, title: 'Fix the login', status: statusRef(IN_PROGRESS) })
const ATTACHMENTS = `${BASE}/${ISSUE.id}/attachments`
const STAGE = `${BASE}/${ISSUE.id}/comments/attachments`
const COMMENTS = `${BASE}/${ISSUE.id}/comments`

const MINE = attachment({ id: attachmentId(1), fileName: 'spec.pdf', issueId: ISSUE.id, sizeBytes: 1536 })
const HERS = attachment({
  id: attachmentId(2),
  fileName: 'her-notes.txt',
  issueId: ISSUE.id,
  uploader: { type: 'member', id: MIA.userId, name: 'Mia', avatarUrl: null },
})
const FROM_AGENT = attachment({
  id: attachmentId(3),
  fileName: 'result.zip',
  issueId: ISSUE.id,
  uploader: { type: 'agent', id: issueId(50), name: 'Builder', avatarUrl: null },
})

/** A file with a size we choose without allocating that much memory. */
function fileOfSize(name: string, size: number): File {
  const file = new File(['x'], name)
  Object.defineProperty(file, 'size', { value: size })
  return file
}

function fileOf(name: string): File {
  return new File(['hello'], name, { type: 'text/plain' })
}

interface World {
  issueFiles: Attachment[]
  comments: Comment[]
}

type Overrides = Record<string, (request: RecordedRequest) => Response | Promise<Response>>

function setup(world: World, overrides: Overrides = {}, role: 'owner' | 'member' = 'owner') {
  const workspace = { ...ACME, role }
  const server = fakeServer({
    'GET /api/me': () => json(200, ADA),
    'GET /api/workspaces': () => json(200, [workspace]),
    [`GET /api/workspaces/${ACME.id}/members`]: () =>
      json(200, [member({ userId: ADA.id, name: 'ada', role }), member({ userId: MIA.userId, name: 'Mia' })]),
    [`GET /api/workspaces/${ACME.id}/agents`]: () => json(200, []),
    [`GET /api/workspaces/${ACME.id}/tasks?issueId=${ISSUE.id}`]: () => json(200, []),
    [`GET /api/workspaces/${ACME.id}/projects?includeArchived=true`]: () => json(200, [ACM_PROJECT]),
    [`GET ${BASE}/key/ACM-7`]: () => json(200, ISSUE),
    [`GET ${COMMENTS}`]: () => json(200, world.comments),
    [`GET ${ATTACHMENTS}`]: () => json(200, world.issueFiles),
    ...overrides,
  })
  const view = renderRoutes(routes, ['/w/acme/issues/ACM-7'])
  return { server, ...view }
}

async function openIssue() {
  await screen.findByRole('heading', { name: 'Fix the login' })
}

function sentFile(request: RecordedRequest | undefined): File | null {
  const form = request?.rawBody
  const file = form instanceof FormData ? form.get('file') : null
  return file instanceof File ? file : null
}

describe('attachments on the issue page', () => {
  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/'
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  describe('showing files', () => {
    it('lists the files of the issue as download links with size, uploader and date', async () => {
      setup({ issueFiles: [MINE, HERS], comments: [] })
      await openIssue()

      const list = await screen.findByRole('list', { name: 'Attachments of the issue' })
      const first = within(list).getByRole('link', { name: 'spec.pdf' })
      expect(first).toHaveAttribute('href', MINE.url)
      expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('1.5 KB · ada')
      expect(within(list).getByRole('link', { name: 'her-notes.txt' })).toHaveAttribute('href', HERS.url)
    })

    it('says so when the issue has no files', async () => {
      setup({ issueFiles: [], comments: [] })
      await openIssue()

      expect(await screen.findByText('No attachments yet.')).toBeInTheDocument()
    })

    it('shows the files of a comment under that comment', async () => {
      const withFile = comment({ id: issueId(21), issueId: ISSUE.id, body: 'Here is the log', attachments: [FROM_AGENT] })
      const plain = comment({ id: issueId(22), issueId: ISSUE.id, body: 'Thanks' })
      setup({ issueFiles: [], comments: [withFile, plain] })
      await openIssue()

      const timeline = await screen.findByRole('list', { name: 'Comments' })
      const files = within(timeline).getByRole('list', { name: 'Files of the comment by ada' })
      expect(within(files).getByRole('link', { name: 'result.zip' })).toHaveAttribute('href', FROM_AGENT.url)
      expect(within(timeline).getAllByRole('list', { name: /^Files of the comment/ })).toHaveLength(1)
    })

    it('fetches the files again when the issue changes live', async () => {
      const client = new QueryClient()
      client.setQueryData(issueKeys.attachments(ACME.id, ISSUE.id), [MINE])
      client.setQueryData(issueKeys.attachments(ACME.id, issueId(8)), [])

      applyWorkspaceEvent(client, ACME.id, 'issue.updated', { issueId: ISSUE.id, changedFields: ['attachments'] })

      expect(client.getQueryState(issueKeys.attachments(ACME.id, ISSUE.id))?.isInvalidated).toBe(true)
      expect(client.getQueryState(issueKeys.attachments('0198f1c0-0000-7000-8000-0000000000a2', ISSUE.id))).toBeUndefined()
    })
  })

  describe('deleting a file', () => {
    it('asks first, then deletes and shows the list without the file', async () => {
      const world: World = { issueFiles: [MINE, HERS], comments: [] }
      const { server } = setup(world, {
        [`DELETE ${ATTACHMENTS}/${MINE.id}`]: () => {
          world.issueFiles = [HERS]
          return noContent()
        },
      })
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'Delete spec.pdf' }))
      expect(server.calls(`DELETE ${ATTACHMENTS}/${MINE.id}`)).toHaveLength(0)
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))

      await waitFor(() => expect(screen.queryByRole('link', { name: 'spec.pdf' })).not.toBeInTheDocument())
      expect(screen.getByRole('link', { name: 'her-notes.txt' })).toBeInTheDocument()
    })

    it('sends nothing when the question is cancelled', async () => {
      const { server } = setup({ issueFiles: [MINE], comments: [] })
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'Delete spec.pdf' }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))

      expect(screen.getByRole('link', { name: 'spec.pdf' })).toBeInTheDocument()
      expect(server.requests.filter((request) => request.method === 'DELETE')).toEqual([])
    })

    it('tells the person when the server refuses', async () => {
      setup(
        { issueFiles: [MINE], comments: [] },
        { [`DELETE ${ATTACHMENTS}/${MINE.id}`]: () => problem(403, { code: 'attachment.delete_forbidden', detail: 'Not yours to delete' }) },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.click(await screen.findByRole('button', { name: 'Delete spec.pdf' }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))

      expect(await screen.findByText('Not yours to delete')).toBeInTheDocument()
    })

    it('offers delete to a member only for the files they uploaded', async () => {
      setup({ issueFiles: [MINE, HERS, FROM_AGENT], comments: [] }, {}, 'member')
      await openIssue()

      expect(await screen.findByRole('button', { name: 'Delete spec.pdf' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete her-notes.txt' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete result.zip' })).not.toBeInTheDocument()
    })

    it('offers delete for every file to an owner, an agent upload included', async () => {
      setup({ issueFiles: [MINE, HERS, FROM_AGENT], comments: [] }, {}, 'owner')
      await openIssue()

      expect(await screen.findByRole('button', { name: 'Delete spec.pdf' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Delete her-notes.txt' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Delete result.zip' })).toBeInTheDocument()
    })
  })

  describe('adding a file to the issue', () => {
    it('uploads the chosen file as a form and shows it in the list', async () => {
      const world: World = { issueFiles: [], comments: [] }
      const uploaded = attachment({ id: attachmentId(9), fileName: 'plan.txt', issueId: ISSUE.id })
      const { server } = setup(world, {
        [`POST ${ATTACHMENTS}`]: () => {
          world.issueFiles = [uploaded]
          return json(201, uploaded)
        },
      })
      await openIssue()
      const user = userEvent.setup()

      await user.upload(await screen.findByLabelText('Files to attach to the issue'), fileOf('plan.txt'))

      expect(await screen.findByRole('link', { name: 'plan.txt' })).toHaveAttribute('href', uploaded.url)
      const request = server.calls(`POST ${ATTACHMENTS}`)[0]
      expect(sentFile(request)?.name).toBe('plan.txt')
      expect(request?.headers.get('Content-Type')).toBeNull()
    })

    it('shows the server explanation when the upload fails', async () => {
      setup(
        { issueFiles: [], comments: [] },
        { [`POST ${ATTACHMENTS}`]: () => problem(400, { code: 'attachment.invalid_name', detail: 'The file name is not valid.' }) },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.upload(await screen.findByLabelText('Files to attach to the issue'), fileOf('bad.txt'))

      expect(await screen.findByText('The file name is not valid.')).toBeInTheDocument()
      expect(screen.getByText('No attachments yet.')).toBeInTheDocument()
    })

    it('names the limit when the server answers 413', async () => {
      setup(
        { issueFiles: [], comments: [] },
        { [`POST ${ATTACHMENTS}`]: () => problem(413, { code: 'upload.too_large', detail: 'The file is too large.' }) },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.upload(await screen.findByLabelText('Files to attach to the issue'), fileOf('video.mov'))

      expect(await screen.findByText('video.mov is larger than 10 MB.')).toBeInTheDocument()
    })

    it('does not send a file over 10 MB or an empty one', async () => {
      const { server } = setup({ issueFiles: [], comments: [] })
      await openIssue()
      const user = userEvent.setup()
      const input = await screen.findByLabelText('Files to attach to the issue')

      await user.upload(input, fileOfSize('huge.iso', 10 * 1024 * 1024 + 1))
      await user.upload(input, fileOfSize('empty.txt', 0))

      expect(await screen.findByText('huge.iso is larger than 10 MB.')).toBeInTheDocument()
      expect(screen.getByText('empty.txt is empty.')).toBeInTheDocument()
      expect(server.calls(`POST ${ATTACHMENTS}`)).toHaveLength(0)
    })

    it('does not send a file when the issue already has 100', async () => {
      const full = Array.from({ length: 100 }, (_, n) =>
        attachment({ id: attachmentId(n + 1), fileName: `file-${n + 1}.txt`, issueId: ISSUE.id }),
      )
      const { server } = setup({ issueFiles: full, comments: [] })
      await openIssue()
      const user = userEvent.setup()

      // The limit counts the files the page knows about, so wait for the list.
      await screen.findByRole('list', { name: 'Attachments of the issue' })
      await user.upload(screen.getByLabelText('Files to attach to the issue'), fileOf('one-more.txt'))

      expect(await screen.findByText('An issue can have at most 100 files.')).toBeInTheDocument()
      expect(server.calls(`POST ${ATTACHMENTS}`)).toHaveLength(0)
    })
  })

  describe('files of a new comment', () => {
    const SENT = comment({ id: issueId(31), issueId: ISSUE.id, body: 'See the file' })

    function stagedAs(n: number, name: string): Attachment {
      return attachment({ id: attachmentId(40 + n), fileName: name, issueId: ISSUE.id })
    }

    it('uploads each file at once, and the comment names the uploaded files', async () => {
      const first = stagedAs(1, 'a.txt')
      const second = stagedAs(2, 'b.txt')
      const queue = [first, second]
      const { server } = setup(
        { issueFiles: [], comments: [] },
        {
          [`POST ${STAGE}`]: () => json(201, queue.shift()),
          [`POST ${COMMENTS}`]: () => json(201, SENT),
        },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.upload(screen.getByLabelText('Files to attach'), [fileOf('a.txt'), fileOf('b.txt')])
      const chips = await screen.findByRole('list', { name: 'Files for this comment' })
      await waitFor(() => expect(within(chips).queryByText('Uploading…')).not.toBeInTheDocument())
      expect(server.calls(`POST ${STAGE}`)).toHaveLength(2)
      expect(sentFile(server.calls(`POST ${STAGE}`)[0])?.name).toBe('a.txt')

      await user.type(screen.getByLabelText('Add a comment'), 'See the file')
      await user.click(screen.getByRole('button', { name: 'Comment' }))

      await waitFor(() => expect(server.calls(`POST ${COMMENTS}`)).toHaveLength(1))
      expect(server.calls(`POST ${COMMENTS}`)[0]?.body).toEqual({ body: 'See the file', attachmentIds: [first.id, second.id] })
      // The files now belong to the comment: the box is empty again.
      await waitFor(() => expect(screen.queryByRole('list', { name: 'Files for this comment' })).not.toBeInTheDocument())
    })

    it('sends a plain comment without the list of IDs', async () => {
      const { server } = setup({ issueFiles: [], comments: [] }, { [`POST ${COMMENTS}`]: () => json(201, SENT) })
      await openIssue()
      const user = userEvent.setup()

      await user.type(screen.getByLabelText('Add a comment'), 'No files')
      await user.click(screen.getByRole('button', { name: 'Comment' }))

      await waitFor(() => expect(server.calls(`POST ${COMMENTS}`)).toHaveLength(1))
      expect(server.calls(`POST ${COMMENTS}`)[0]?.body).toEqual({ body: 'No files' })
    })

    it('deletes a file the person takes out again, and does not send its ID', async () => {
      const staged = stagedAs(1, 'oops.txt')
      const { server } = setup(
        { issueFiles: [], comments: [] },
        {
          [`POST ${STAGE}`]: () => json(201, staged),
          [`DELETE ${ATTACHMENTS}/${staged.id}`]: () => noContent(),
          [`POST ${COMMENTS}`]: () => json(201, SENT),
        },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.upload(screen.getByLabelText('Files to attach'), fileOf('oops.txt'))
      await user.click(await screen.findByRole('button', { name: 'Remove oops.txt' }))

      await waitFor(() => expect(screen.queryByText('oops.txt')).not.toBeInTheDocument())
      expect(server.calls(`DELETE ${ATTACHMENTS}/${staged.id}`)).toHaveLength(1)
      await user.type(screen.getByLabelText('Add a comment'), 'Never mind')
      await user.click(screen.getByRole('button', { name: 'Comment' }))
      await waitFor(() => expect(server.calls(`POST ${COMMENTS}`)).toHaveLength(1))
      expect(server.calls(`POST ${COMMENTS}`)[0]?.body).toEqual({ body: 'Never mind' })
    })

    it('keeps the file in the box when removing it fails', async () => {
      const staged = stagedAs(1, 'stuck.txt')
      setup(
        { issueFiles: [], comments: [] },
        {
          [`POST ${STAGE}`]: () => json(201, staged),
          [`DELETE ${ATTACHMENTS}/${staged.id}`]: () => problem(503, { code: 'storage.unavailable', detail: 'File storage is not available.' }),
        },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.upload(screen.getByLabelText('Files to attach'), fileOf('stuck.txt'))
      await user.click(await screen.findByRole('button', { name: 'Remove stuck.txt' }))

      expect(await screen.findByText('File storage is not available.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Remove stuck.txt' })).toBeEnabled()
    })

    it('waits for an upload before the comment can be sent', async () => {
      let finish: (response: Response) => void = () => undefined
      const staged = stagedAs(1, 'slow.txt')
      const { server } = setup(
        { issueFiles: [], comments: [] },
        {
          [`POST ${STAGE}`]: () => new Promise<Response>((resolve) => (finish = resolve)),
          [`POST ${COMMENTS}`]: () => json(201, SENT),
        },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.upload(screen.getByLabelText('Files to attach'), fileOf('slow.txt'))
      await user.type(screen.getByLabelText('Add a comment'), 'Wait for it')
      expect(screen.getByText('Uploading…')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Comment' })).toBeDisabled()
      // The keyboard shortcut must not get around the button.
      await user.type(screen.getByLabelText('Add a comment'), '{Control>}{Enter}{/Control}')
      expect(server.calls(`POST ${COMMENTS}`)).toHaveLength(0)

      finish(json(201, staged))
      await waitFor(() => expect(screen.getByRole('button', { name: 'Comment' })).toBeEnabled())
      await user.click(screen.getByRole('button', { name: 'Comment' }))

      await waitFor(() => expect(server.calls(`POST ${COMMENTS}`)).toHaveLength(1))
      expect(server.calls(`POST ${COMMENTS}`)[0]?.body).toEqual({ body: 'Wait for it', attachmentIds: [staged.id] })
    })

    it('shows a failed upload on its own and leaves it out of the comment', async () => {
      const good = stagedAs(1, 'good.txt')
      const { server } = setup(
        { issueFiles: [], comments: [] },
        {
          [`POST ${STAGE}`]: (request) =>
            sentFile(request)?.name === 'bad.txt' ? problem(400, { code: 'attachment.invalid_name', detail: 'The file name is not valid.' }) : json(201, good),
          [`POST ${COMMENTS}`]: () => json(201, SENT),
        },
      )
      await openIssue()
      const user = userEvent.setup()

      await user.upload(screen.getByLabelText('Files to attach'), [fileOf('good.txt'), fileOf('bad.txt')])
      expect(await screen.findByText('The file name is not valid.')).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByText('Uploading…')).not.toBeInTheDocument())
      await user.type(screen.getByLabelText('Add a comment'), 'Partly')
      await user.click(screen.getByRole('button', { name: 'Comment' }))

      await waitFor(() => expect(server.calls(`POST ${COMMENTS}`)).toHaveLength(1))
      expect(server.calls(`POST ${COMMENTS}`)[0]?.body).toEqual({ body: 'Partly', attachmentIds: [good.id] })
    })

    it('refuses a file over 10 MB before sending it', async () => {
      const { server } = setup({ issueFiles: [], comments: [] })
      await openIssue()
      const user = userEvent.setup()

      await user.upload(screen.getByLabelText('Files to attach'), fileOfSize('huge.iso', 10 * 1024 * 1024 + 1))

      expect(await screen.findByRole('alert')).toHaveTextContent('huge.iso is larger than 10 MB.')
      expect(server.calls(`POST ${STAGE}`)).toHaveLength(0)
      expect(screen.queryByRole('list', { name: 'Files for this comment' })).not.toBeInTheDocument()
    })

    it('takes at most 10 files for one comment', async () => {
      let n = 0
      const { server } = setup(
        { issueFiles: [], comments: [] },
        { [`POST ${STAGE}`]: () => json(201, stagedAs(++n, `uploaded-${n}.txt`)) },
      )
      await openIssue()
      const user = userEvent.setup()
      const files = Array.from({ length: 11 }, (_, index) => fileOf(`file-${index + 1}.txt`))

      await user.upload(screen.getByLabelText('Files to attach'), files)

      expect(await screen.findByRole('alert')).toHaveTextContent('A comment can have at most 10 files.')
      await waitFor(() => expect(server.calls(`POST ${STAGE}`)).toHaveLength(10))
      expect(sentFile(server.calls(`POST ${STAGE}`)[9])?.name).toBe('file-10.txt')
      expect(within(screen.getByRole('list', { name: 'Files for this comment' })).getAllByRole('listitem')).toHaveLength(10)
    })
  })
})
