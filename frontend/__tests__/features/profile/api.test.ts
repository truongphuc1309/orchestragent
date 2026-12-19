import { beforeEach, describe, expect, it, vi } from 'vitest'
import { meSchema } from '@/features/auth'
import { removeAvatar, updateProfile, uploadAvatar } from '@/features/profile/api'
import { apiRequest } from '@/shared/api/client'
import { SAMPLE_ME } from '../../support/samples'

vi.mock('@/features/auth', () => ({ meSchema: { name: 'meSchema' } }))
vi.mock('@/shared/api/client', () => ({ apiRequest: vi.fn() }))

beforeEach(() => {
  vi.mocked(apiRequest).mockReset().mockResolvedValue(SAMPLE_ME)
})

describe('profile API', () => {
  it('sends the name and the about text, and reads the whole profile back', async () => {
    const change = { displayName: 'Countess', bio: '' }
    await expect(updateProfile(change)).resolves.toEqual(SAMPLE_ME)
    expect(apiRequest).toHaveBeenCalledWith('/api/me', meSchema, { method: 'PATCH', body: change })
  })

  it('uploads the picture as the form part "file"', async () => {
    await expect(uploadAvatar(new Blob(['png'], { type: 'image/png' }))).resolves.toEqual(SAMPLE_ME)
    const [path, schema, options] = vi.mocked(apiRequest).mock.calls[0] ?? []
    expect([path, schema, options?.method]).toEqual(['/api/me/avatar', meSchema, 'PUT'])
    if (!(options?.body instanceof FormData)) throw new Error('the body must be a form')
    expect([...options.body.keys()]).toEqual(['file'])
    expect(options.body.get('file')).toMatchObject({ name: 'avatar.png', type: 'image/png', size: 3 })
  })

  it('removes the picture', async () => {
    await expect(removeAvatar()).resolves.toEqual(SAMPLE_ME)
    expect(apiRequest).toHaveBeenCalledWith('/api/me/avatar', meSchema, { method: 'DELETE' })
  })
})
