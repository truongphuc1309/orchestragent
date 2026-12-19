import type { Role } from '@/features/workspace'
import type { Issue } from './schemas'

/**
 * Who may delete an issue: its creator, admins and owners. The truth is the backend's `IssuePolicy`; this only hides the
 * button. Every member may create and edit.
 */
export function canDeleteIssue(role: Role, meId: string, issue: Pick<Issue, 'creator'>): boolean {
  return issue.creator.id === meId || role !== 'member'
}
