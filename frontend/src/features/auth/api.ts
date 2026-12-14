import { apiRequest, apiSend } from '@/shared/api/client'
import { isApiError } from '@/shared/api/errors'
import { deviceRequestSchema, meSchema, type DeviceRequest, type Me } from './schemas'

export function fetchMe(): Promise<Me> {
  return apiRequest('/api/me', meSchema)
}

/** Ends this browser's session. A 401 means it had already ended, which is what the caller wants. */
export async function signOut(): Promise<void> {
  try {
    await apiSend('/api/auth/logout', { method: 'POST' })
  } catch (error) {
    if (!isApiError(error, 401)) throw error
  }
}

function devicePath(userCode: string): string {
  return `/api/auth/device/${encodeURIComponent(userCode)}`
}

export function fetchDeviceRequest(userCode: string): Promise<DeviceRequest> {
  return apiRequest(devicePath(userCode), deviceRequestSchema)
}

export function approveDeviceRequest(userCode: string): Promise<void> {
  return apiSend(`${devicePath(userCode)}/approve`, { method: 'POST' })
}

export function denyDeviceRequest(userCode: string): Promise<void> {
  return apiSend(`${devicePath(userCode)}/deny`, { method: 'POST' })
}
