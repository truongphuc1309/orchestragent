import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  acceptInvitation,
  changeRole,
  createWorkspace,
  fetchInvitation,
  fetchInvitations,
  fetchMembers,
  fetchMyInvitations,
  fetchOverview,
  fetchWorkspaces,
  invite,
  leaveWorkspace,
  markWorkspaceOpened,
  removeMember,
  removeWorkspaceAvatar,
  renameWorkspace,
  resendInvitation,
  revokeInvitation,
  uploadWorkspaceAvatar,
} from '@/features/workspace/api'
import {
  OTHER_MEMBER,
  SAMPLE_INVITATION,
  SAMPLE_INVITATION_PAGE,
  SAMPLE_MEMBER,
  SAMPLE_OVERVIEW,
  SAMPLE_WORKSPACE,
} from '../../support/samples'
import { noContent, problem, server } from '../../support/server'

const WS = SAMPLE_WORKSPACE.id
const base = `/api/workspaces/${WS}`

/** The names of the form's file parts, by part name. */
function fileParts(form: { forEach: (fn: (value: unknown, key: string) => void) => void }) {
  const parts: Record<string, string> = {}
  form.forEach((value, key) => {
    if (typeof value === 'object' && value !== null && 'name' in value && typeof value.name === 'string')
      parts[key] = value.name
  })
  return parts
}

type Seen = {
  method: string
  path: string
  body: unknown
  csrf: string | null
}

/** Answers one request with `answer` and records what was sent. */
function expectCall(method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string, answer: () => Response) {
  const seen: Seen[] = []
  server.use(
    http[method](path, async ({ request }) => {
      const type = request.headers.get('Content-Type') ?? ''
      const body = type.includes('application/json')
        ? await request.json()
        : request.method === 'PUT'
          ? fileParts(await request.formData())
          : null
      seen.push({
        method: request.method,
        path: new URL(request.url).pathname,
        body,
        csrf: request.headers.get('X-XSRF-TOKEN'),
      })
      return answer()
    }),
  )
  return seen
}

describe('workspace API', () => {
  it('lists the workspaces', async () => {
    expectCall('get', '/api/workspaces', () => HttpResponse.json([SAMPLE_WORKSPACE]))
    await expect(fetchWorkspaces()).resolves.toEqual([SAMPLE_WORKSPACE])
  })

  it('refuses a list of the wrong shape', async () => {
    expectCall('get', '/api/workspaces', () => HttpResponse.json({ workspaces: [] }))
    await expect(fetchWorkspaces()).rejects.toThrow()
  })

  it('creates a workspace with its name and key, with the CSRF header', async () => {
    document.cookie = 'XSRF-TOKEN=csrf-ws; path=/'
    const seen = expectCall('post', '/api/workspaces', () => HttpResponse.json(SAMPLE_WORKSPACE, { status: 201 }))
    await expect(createWorkspace({ name: 'Acme', key: 'ACME' })).resolves.toEqual(SAMPLE_WORKSPACE)
    expect(seen).toEqual([
      {
        method: 'POST',
        path: '/api/workspaces',
        body: { name: 'Acme', key: 'ACME' },
        csrf: 'csrf-ws',
      },
    ])
  })

  it('passes a taken key on as an ApiError', async () => {
    expectCall('post', '/api/workspaces', () => problem(409, 'workspace.key_taken'))
    await expect(createWorkspace({ name: 'Acme', key: 'ACME' })).rejects.toMatchObject({
      status: 409,
      code: 'workspace.key_taken',
    })
  })

  it('renames a workspace', async () => {
    const seen = expectCall('patch', base, () => HttpResponse.json({ ...SAMPLE_WORKSPACE, name: 'Acme Inc' }))
    await expect(renameWorkspace(WS, 'Acme Inc')).resolves.toMatchObject({
      name: 'Acme Inc',
    })
    expect(seen[0]?.body).toEqual({ name: 'Acme Inc' })
  })

  it('uploads the picture as the file part of a form', async () => {
    const seen = expectCall('put', `${base}/avatar`, () => HttpResponse.json(SAMPLE_WORKSPACE))
    await uploadWorkspaceAvatar(WS, new Blob(['png'], { type: 'image/png' }))
    // jsdom loses the file name on the way; the part name is what the server reads.
    expect(Object.keys(Object(seen[0]?.body))).toEqual(['file'])
  })

  it('removes the picture', async () => {
    const seen = expectCall('delete', `${base}/avatar`, () => HttpResponse.json(SAMPLE_WORKSPACE))
    await removeWorkspaceAvatar(WS)
    expect(seen).toHaveLength(1)
  })

  it('marks a workspace as opened', async () => {
    const seen = expectCall('post', `${base}/opened`, noContent)
    await expect(markWorkspaceOpened(WS)).resolves.toBeUndefined()
    expect(seen).toHaveLength(1)
  })

  it('reads the overview', async () => {
    expectCall('get', `${base}/overview`, () => HttpResponse.json(SAMPLE_OVERVIEW))
    await expect(fetchOverview(WS)).resolves.toEqual(SAMPLE_OVERVIEW)
  })
})

describe('members API', () => {
  it('lists the members', async () => {
    expectCall('get', `${base}/members`, () => HttpResponse.json([SAMPLE_MEMBER, OTHER_MEMBER]))
    await expect(fetchMembers(WS)).resolves.toEqual([SAMPLE_MEMBER, OTHER_MEMBER])
  })

  it('changes a role', async () => {
    const seen = expectCall('patch', `${base}/members/${OTHER_MEMBER.userId}`, () =>
      HttpResponse.json({ ...OTHER_MEMBER, role: 'admin' }),
    )
    await expect(changeRole(WS, OTHER_MEMBER.userId, 'admin')).resolves.toMatchObject({ role: 'admin' })
    expect(seen[0]?.body).toEqual({ role: 'admin' })
  })

  it('removes a member and leaves', async () => {
    const removed = expectCall('delete', `${base}/members/${OTHER_MEMBER.userId}`, noContent)
    const left = expectCall('post', `${base}/leave`, noContent)
    await removeMember(WS, OTHER_MEMBER.userId)
    await leaveWorkspace(WS)
    expect([removed.length, left.length]).toEqual([1, 1])
  })

  it('passes the last-owner refusal on', async () => {
    expectCall('post', `${base}/leave`, () => problem(409, 'member.last_owner'))
    await expect(leaveWorkspace(WS)).rejects.toMatchObject({
      status: 409,
      code: 'member.last_owner',
    })
  })
})

describe('invitations API', () => {
  it('lists the pending invitations', async () => {
    expectCall('get', `${base}/invitations`, () => HttpResponse.json([SAMPLE_INVITATION]))
    await expect(fetchInvitations(WS)).resolves.toEqual([SAMPLE_INVITATION])
  })

  it('sends every address in one list', async () => {
    const seen = expectCall('post', `${base}/invitations`, () =>
      HttpResponse.json([SAMPLE_INVITATION], { status: 201 }),
    )
    await invite(WS, [
      { email: 'sam@acme.dev', role: 'member' },
      { email: 'kim@acme.dev', role: 'admin' },
    ])
    expect(seen[0]?.body).toEqual({
      invitations: [
        { email: 'sam@acme.dev', role: 'member' },
        { email: 'kim@acme.dev', role: 'admin' },
      ],
    })
  })

  it('resends and revokes one invitation', async () => {
    const resent = expectCall('post', `${base}/invitations/${SAMPLE_INVITATION.id}/resend`, () =>
      HttpResponse.json(SAMPLE_INVITATION),
    )
    const revoked = expectCall('delete', `${base}/invitations/${SAMPLE_INVITATION.id}`, noContent)
    await expect(resendInvitation(WS, SAMPLE_INVITATION.id)).resolves.toEqual(SAMPLE_INVITATION)
    await revokeInvitation(WS, SAMPLE_INVITATION.id)
    expect([resent.length, revoked.length]).toEqual([1, 1])
  })

  it("reads the person's invitations, one invitation, and joins", async () => {
    expectCall('get', '/api/me/invitations', () => HttpResponse.json([SAMPLE_INVITATION_PAGE]))
    expectCall('get', `/api/invitations/${SAMPLE_INVITATION_PAGE.id}`, () => HttpResponse.json(SAMPLE_INVITATION_PAGE))
    const joined = expectCall('post', `/api/invitations/${SAMPLE_INVITATION_PAGE.id}/accept`, () =>
      HttpResponse.json(SAMPLE_WORKSPACE),
    )
    await expect(fetchMyInvitations()).resolves.toEqual([SAMPLE_INVITATION_PAGE])
    await expect(fetchInvitation(SAMPLE_INVITATION_PAGE.id)).resolves.toEqual(SAMPLE_INVITATION_PAGE)
    await expect(acceptInvitation(SAMPLE_INVITATION_PAGE.id)).resolves.toEqual(SAMPLE_WORKSPACE)
    expect(joined).toHaveLength(1)
  })

  it('escapes IDs in the address', async () => {
    const seen = expectCall('get', '/api/invitations/:id', () => HttpResponse.json(SAMPLE_INVITATION_PAGE))
    await fetchInvitation('a/b')
    expect(seen[0]?.path).toBe('/api/invitations/a%2Fb')
  })
})
