import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/features/workspace/api'
import {
  invitationQueryKey,
  invitationsQueryKey,
  membersQueryKey,
  myInvitationsQueryKey,
  overviewQueryKey,
  useAcceptInvitation,
  useChangeRole,
  useCreateWorkspace,
  useInvitation,
  useInvite,
  useLeaveWorkspace,
  useMarkWorkspaceOpened,
  useMembers,
  useMyInvitations,
  useOverview,
  usePendingInvitations,
  useRemoveMember,
  useRemoveWorkspaceAvatar,
  useRenameWorkspace,
  useResendInvitation,
  useRevokeInvitation,
  useUploadWorkspaceAvatar,
  useWorkspaces,
  workspacesQueryKey,
} from '@/features/workspace/hooks'
import type { Member, Workspace } from '@/features/workspace/schemas'
import {
  OTHER_MEMBER,
  OTHER_WORKSPACE,
  SAMPLE_INVITATION,
  SAMPLE_INVITATION_PAGE,
  SAMPLE_MEMBER,
  SAMPLE_OVERVIEW,
  SAMPLE_WORKSPACE,
} from '../../support/samples'
import { createTestQueryClient, withQueryClient } from '../../support/query'

vi.mock('@/features/workspace/api', () => ({
  acceptInvitation: vi.fn(),
  changeRole: vi.fn(),
  createWorkspace: vi.fn(),
  fetchInvitation: vi.fn(),
  fetchInvitations: vi.fn(),
  fetchMembers: vi.fn(),
  fetchMyInvitations: vi.fn(),
  fetchOverview: vi.fn(),
  fetchWorkspaces: vi.fn(),
  invite: vi.fn(),
  leaveWorkspace: vi.fn(),
  markWorkspaceOpened: vi.fn(),
  removeMember: vi.fn(),
  removeWorkspaceAvatar: vi.fn(),
  renameWorkspace: vi.fn(),
  resendInvitation: vi.fn(),
  revokeInvitation: vi.fn(),
  uploadWorkspaceAvatar: vi.fn(),
}))

const ACME: Workspace = { ...SAMPLE_WORKSPACE }
const NINE: Workspace = { ...OTHER_WORKSPACE }
const ANA: Member = { ...SAMPLE_MEMBER }
const LENA: Member = { ...OTHER_MEMBER }
const WS = ACME.id
const PICTURE = new Blob(['png'], { type: 'image/png' })

beforeEach(() => {
  vi.resetAllMocks()
})

function setup() {
  const client = createTestQueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  return { client, invalidate, wrapper: withQueryClient(client) }
}

describe('query keys', () => {
  it('start with the workspace for workspace data, with the person for theirs', () => {
    expect(workspacesQueryKey).toEqual(['workspaces'])
    expect(membersQueryKey(WS)).toEqual(['workspaces', WS, 'members'])
    expect(invitationsQueryKey(WS)).toEqual(['workspaces', WS, 'invitations'])
    expect(overviewQueryKey(WS)).toEqual(['workspaces', WS, 'overview'])
    expect(myInvitationsQueryKey).toEqual(['me', 'invitations'])
    expect(invitationQueryKey('i')).toEqual(['invitations', 'i'])
  })
})

describe('queries', () => {
  it('read workspaces, members, overview and invitations', async () => {
    vi.mocked(api.fetchWorkspaces).mockResolvedValue([ACME])
    vi.mocked(api.fetchMembers).mockResolvedValue([ANA])
    vi.mocked(api.fetchOverview).mockResolvedValue(SAMPLE_OVERVIEW)
    vi.mocked(api.fetchInvitations).mockResolvedValue([{ ...SAMPLE_INVITATION }])
    vi.mocked(api.fetchMyInvitations).mockResolvedValue([{ ...SAMPLE_INVITATION_PAGE }])
    vi.mocked(api.fetchInvitation).mockResolvedValue({
      ...SAMPLE_INVITATION_PAGE,
    })
    const { wrapper } = setup()
    const { result } = renderHook(
      () => ({
        workspaces: useWorkspaces(),
        members: useMembers(WS),
        overview: useOverview(WS),
        pending: usePendingInvitations(WS),
        mine: useMyInvitations(),
        one: useInvitation(SAMPLE_INVITATION_PAGE.id),
      }),
      { wrapper },
    )
    await waitFor(() => expect(result.current.one.isSuccess).toBe(true))
    await waitFor(() => expect(result.current.pending.isSuccess).toBe(true))
    expect(result.current.workspaces.data).toEqual([ACME])
    expect(result.current.members.data).toEqual([ANA])
    expect(result.current.overview.data).toEqual(SAMPLE_OVERVIEW)
    expect(result.current.mine.data).toHaveLength(1)
    expect(vi.mocked(api.fetchMembers)).toHaveBeenCalledWith(WS)
    expect(vi.mocked(api.fetchInvitation)).toHaveBeenCalledWith(SAMPLE_INVITATION_PAGE.id)
  })

  it('does not ask for invitations when the person may not see them', () => {
    const { wrapper } = setup()
    renderHook(() => usePendingInvitations(WS, false), { wrapper })
    expect(api.fetchInvitations).not.toHaveBeenCalled()
  })
})

describe('workspace changes', () => {
  it('puts a created workspace first in the list and fetches the list again', async () => {
    vi.mocked(api.createWorkspace).mockResolvedValue(NINE)
    const { client, invalidate, wrapper } = setup()
    client.setQueryData(workspacesQueryKey, [ACME])
    const { result } = renderHook(() => useCreateWorkspace(), { wrapper })
    act(() => result.current.mutate({ name: 'Studio Nine', key: 'SN' }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(vi.mocked(api.createWorkspace).mock.calls[0]?.[0]).toEqual({
      name: 'Studio Nine',
      key: 'SN',
    })
    expect(client.getQueryData(workspacesQueryKey)).toEqual([NINE, ACME])
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['workspaces'],
      exact: true,
    })
  })

  type Driven = { go: () => void; isSuccess: boolean }
  const drive = (mutation: { mutate: (input: never) => void; isSuccess: boolean }, go: () => void): Driven => ({
    go,
    isSuccess: mutation.isSuccess,
  })

  it.each([
    [
      'rename',
      (): Driven => {
        const m = useRenameWorkspace(WS)
        return drive(m, () => m.mutate('Acme Inc'))
      },
      api.renameWorkspace,
      [WS, 'Acme Inc'],
    ],
    [
      'upload',
      (): Driven => {
        const m = useUploadWorkspaceAvatar(WS)
        return drive(m, () => m.mutate(PICTURE))
      },
      api.uploadWorkspaceAvatar,
      [WS, PICTURE],
    ],
    [
      'remove picture',
      (): Driven => {
        const m = useRemoveWorkspaceAvatar(WS)
        return drive(m, () => m.mutate())
      },
      api.removeWorkspaceAvatar,
      [WS],
    ],
  ] as const)('%s replaces the workspace in the list, one change at a time', async (_name, hook, send, args) => {
    const changed: Workspace = { ...ACME, name: 'Changed' }
    vi.mocked(send).mockResolvedValue(changed)
    const { client, wrapper } = setup()
    client.setQueryData(workspacesQueryKey, [ACME, NINE])
    const { result } = renderHook(hook, { wrapper })
    act(() => result.current.go())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(vi.mocked(send).mock.calls[0]).toEqual(args)
    expect(client.getQueryData(workspacesQueryKey)).toEqual([changed, NINE])
    expect(client.getMutationCache().getAll()[0]?.options.scope).toEqual({
      id: 'workspace-settings',
    })
  })

  it('marks a workspace opened and fetches the list again', async () => {
    vi.mocked(api.markWorkspaceOpened).mockResolvedValue(undefined)
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(() => useMarkWorkspaceOpened(), { wrapper })
    act(() => result.current.mutate(WS))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['workspaces'],
      exact: true,
    })
  })
})

describe('member changes', () => {
  it('a role change replaces the member and fetches the workspaces again (the caller may have changed)', async () => {
    const promoted: Member = { ...LENA, role: 'admin' }
    vi.mocked(api.changeRole).mockResolvedValue(promoted)
    const { client, invalidate, wrapper } = setup()
    client.setQueryData(membersQueryKey(WS), [ANA, LENA])
    const { result } = renderHook(() => useChangeRole(WS), { wrapper })
    act(() => result.current.mutate({ userId: LENA.userId, role: 'admin' }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(vi.mocked(api.changeRole).mock.calls[0]).toEqual([WS, LENA.userId, 'admin'])
    expect(client.getQueryData(membersQueryKey(WS))).toEqual([ANA, promoted])
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['workspaces'],
      exact: true,
    })
  })

  it('a removal drops the member and refreshes the overview', async () => {
    vi.mocked(api.removeMember).mockResolvedValue(undefined)
    const { client, invalidate, wrapper } = setup()
    client.setQueryData(membersQueryKey(WS), [ANA, LENA])
    const { result } = renderHook(() => useRemoveMember(WS), { wrapper })
    act(() => result.current.mutate(LENA.userId))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(client.getQueryData(membersQueryKey(WS))).toEqual([ANA])
    expect(invalidate).toHaveBeenCalledWith({ queryKey: overviewQueryKey(WS) })
  })

  it("leaving drops the workspace's cached data and fetches the list again", async () => {
    vi.mocked(api.leaveWorkspace).mockResolvedValue(undefined)
    const { client, invalidate, wrapper } = setup()
    client.setQueryData(membersQueryKey(WS), [ANA, LENA])
    client.setQueryData(membersQueryKey(NINE.id), [ANA])
    const { result } = renderHook(() => useLeaveWorkspace(WS), { wrapper })
    act(() => result.current.mutate())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(client.getQueryData(membersQueryKey(WS))).toBeUndefined()
    expect(client.getQueryData(membersQueryKey(NINE.id))).toEqual([ANA])
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['workspaces'],
      exact: true,
    })
  })
})

describe('invitation changes', () => {
  const NEW = [{ email: 'sam@acme.dev', role: 'member' as const }]

  it.each([
    [
      'invite',
      () => {
        const m = useInvite(WS)
        return { go: () => m.mutate(NEW), isSuccess: m.isSuccess }
      },
      NEW,
    ],
    [
      'resend',
      () => {
        const m = useResendInvitation(WS)
        return {
          go: () => m.mutate(SAMPLE_INVITATION.id),
          isSuccess: m.isSuccess,
        }
      },
      SAMPLE_INVITATION.id,
    ],
    [
      'revoke',
      () => {
        const m = useRevokeInvitation(WS)
        return {
          go: () => m.mutate(SAMPLE_INVITATION.id),
          isSuccess: m.isSuccess,
        }
      },
      SAMPLE_INVITATION.id,
    ],
  ] as const)('%s refreshes the pending list and the overview', async (_name, hook, input) => {
    vi.mocked(api.invite).mockResolvedValue([{ ...SAMPLE_INVITATION }])
    vi.mocked(api.resendInvitation).mockResolvedValue({
      ...SAMPLE_INVITATION,
    })
    vi.mocked(api.revokeInvitation).mockResolvedValue(undefined)
    const { invalidate, wrapper } = setup()
    const { result } = renderHook(hook, { wrapper })
    act(() => result.current.go())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const sent: unknown[] = [
      ...vi.mocked(api.invite).mock.calls,
      ...vi.mocked(api.resendInvitation).mock.calls,
      ...vi.mocked(api.revokeInvitation).mock.calls,
    ]
    expect(sent).toEqual([[WS, input]])
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: invitationsQueryKey(WS),
    })
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: overviewQueryKey(WS),
    })
  })

  it('joining adds the workspace to the list once and refreshes the invitation lists', async () => {
    vi.mocked(api.acceptInvitation).mockResolvedValue(NINE)
    const { client, invalidate, wrapper } = setup()
    client.setQueryData(workspacesQueryKey, [ACME])
    const { result } = renderHook(() => useAcceptInvitation(), { wrapper })
    act(() => result.current.mutate('inv-1'))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(client.getQueryData(workspacesQueryKey)).toEqual([NINE, ACME])
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['me', 'invitations'],
    })
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['invitations', 'inv-1'],
    })

    act(() => result.current.mutate('inv-2'))
    await waitFor(() => expect(vi.mocked(api.acceptInvitation)).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(client.getQueryData(workspacesQueryKey)).toEqual([NINE, ACME])
  })
})
