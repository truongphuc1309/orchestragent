import { apiRequest, apiSend } from '@/shared/api/client'
import { isApiError } from '@/shared/api/errors'
import { machinesSchema, type Machine } from './schemas'

export function fetchMachines(): Promise<Machine[]> {
  return apiRequest('/api/me/machines', machinesSchema)
}

/**
 * Disconnects one of the person's computers: its credentials stop working at once. A 404 means it is not connected
 * any more (disconnected from another tab, or `orchestragent logout`), which is what the caller wants.
 */
export async function disconnectMachine(id: string): Promise<void> {
  try {
    await apiSend(`/api/me/machines/${encodeURIComponent(id)}`, { method: 'DELETE' })
  } catch (error) {
    if (!isApiError(error, 404)) throw error
  }
}
