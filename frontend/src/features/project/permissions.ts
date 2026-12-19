import type { Role } from '@/features/workspace'

/** Create, edit, archive and restore projects. The truth is the backend's `ProjectPolicy`; this only hides buttons. */
export function canManageProjects(role: Role): boolean {
  return role !== 'member'
}
