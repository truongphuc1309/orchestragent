import type { Role } from '@/features/workspace/schemas'

/**
 * Mirrors the server (IssueService.delete): the creator of an issue, and admins and owners, may delete it.
 * Everything else about issues is open to every member.
 */
export function canDeleteIssue(role: Role, isCreator: boolean): boolean {
  return isCreator || role === 'owner' || role === 'admin'
}

/**
 * Mirrors the server: the person who uploaded a file, and admins and owners, may delete it. A file an agent
 * uploaded has no person as uploader, so only admins and owners can delete it.
 */
export function canDeleteAttachment(role: Role, isUploader: boolean): boolean {
  return isUploader || role === 'owner' || role === 'admin'
}
