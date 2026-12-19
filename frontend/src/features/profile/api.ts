import { meSchema, type Me } from '@/features/auth'
import { apiRequest } from '@/shared/api/client'

export type ProfileChange = { displayName: string; bio: string }

/** Every change answers with the whole profile as it is afterwards. */
export function updateProfile(change: ProfileChange): Promise<Me> {
  return apiRequest('/api/me', meSchema, { method: 'PATCH', body: change })
}

export function uploadAvatar(picture: Blob): Promise<Me> {
  const form = new FormData()
  form.set('file', picture, 'avatar.png')
  return apiRequest('/api/me/avatar', meSchema, { method: 'PUT', body: form })
}

export function removeAvatar(): Promise<Me> {
  return apiRequest('/api/me/avatar', meSchema, { method: 'DELETE' })
}
