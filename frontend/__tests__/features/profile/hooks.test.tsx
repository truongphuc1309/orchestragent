import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { removeAvatar, updateProfile, uploadAvatar } from '@/features/profile/api'
import { useRemoveAvatar, useUpdateProfile, useUploadAvatar } from '@/features/profile/hooks'
import { ApiError } from '@/shared/api/errors'
import { createTestQueryClient, withQueryClient } from '../../support/query'
import { SAMPLE_ME } from '../../support/samples'

vi.mock('@/features/auth', () => ({ meQueryKey: ['me'] }))
vi.mock('@/features/profile/api', () => ({ updateProfile: vi.fn(), uploadAvatar: vi.fn(), removeAvatar: vi.fn() }))

const CHANGED = { ...SAMPLE_ME, displayName: 'Countess', avatarUrl: null }

beforeEach(() => {
  vi.mocked(updateProfile).mockReset()
  vi.mocked(uploadAvatar).mockReset()
  vi.mocked(removeAvatar).mockReset()
})

function setup() {
  const client = createTestQueryClient()
  client.setQueryData(['me'], SAMPLE_ME)
  client.setQueryData(['me', 'machines'], [])
  return { client, wrapper: withQueryClient(client) }
}

describe('profile changes', () => {
  it('puts the answer of each change into the cached person', async () => {
    const { client, wrapper } = setup()
    const { result } = renderHook(
      () => ({ update: useUpdateProfile(), upload: useUploadAvatar(), remove: useRemoveAvatar() }),
      { wrapper },
    )

    vi.mocked(updateProfile).mockResolvedValue(CHANGED)
    act(() => result.current.update.mutate({ displayName: 'Countess', bio: '' }))
    await waitFor(() => expect(client.getQueryData(['me'])).toEqual(CHANGED))
    expect(vi.mocked(updateProfile).mock.calls[0]?.[0]).toEqual({ displayName: 'Countess', bio: '' })

    const picture = new Blob(['png'])
    vi.mocked(uploadAvatar).mockResolvedValue(SAMPLE_ME)
    act(() => result.current.upload.mutate(picture))
    await waitFor(() => expect(client.getQueryData(['me'])).toEqual(SAMPLE_ME))
    expect(vi.mocked(uploadAvatar).mock.calls[0]?.[0]).toBe(picture)

    vi.mocked(removeAvatar).mockResolvedValue(CHANGED)
    act(() => result.current.remove.mutate())
    await waitFor(() => expect(client.getQueryData(['me'])).toEqual(CHANGED))
    expect(client.getQueryData(['me', 'machines'])).toEqual([])
  })

  it('keeps the cached person when a change fails', async () => {
    const { client, wrapper } = setup()
    vi.mocked(uploadAvatar).mockRejectedValue(new ApiError({ status: 503, code: 'storage.unavailable' }))
    const { result } = renderHook(() => useUploadAvatar(), { wrapper })
    act(() => result.current.mutate(new Blob(['png'])))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(client.getQueryData(['me'])).toEqual(SAMPLE_ME)
  })

  it('sends a second change only after the first has answered', async () => {
    const { wrapper } = setup()
    let answer: (me: typeof SAMPLE_ME) => void = () => {}
    vi.mocked(updateProfile).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    vi.mocked(uploadAvatar).mockResolvedValue(SAMPLE_ME)
    const { result } = renderHook(() => ({ update: useUpdateProfile(), upload: useUploadAvatar() }), { wrapper })
    act(() => {
      result.current.update.mutate({ displayName: 'Countess', bio: '' })
      result.current.upload.mutate(new Blob(['png']))
    })
    await waitFor(() => expect(updateProfile).toHaveBeenCalledOnce())
    expect(uploadAvatar).not.toHaveBeenCalled()
    act(() => answer(SAMPLE_ME))
    await waitFor(() => expect(uploadAvatar).toHaveBeenCalledOnce())
  })
})
