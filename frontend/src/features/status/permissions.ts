import type { Role } from '@/features/workspace'

/** Create, edit, move and delete statuses. The truth is the backend's `StatusPolicy`; this only hides buttons. */
export function canManageStatuses(role: Role): boolean {
  return role !== 'member'
}
