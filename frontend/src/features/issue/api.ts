import { z } from 'zod'
import { apiRequest } from '@/shared/api/client'
import {
  attachmentSchema,
  commentSchema,
  issueListSchema,
  issueSchema,
  type AssigneeRef,
  type Attachment,
  type Comment,
  type Issue,
  type IssueList,
  type MoveTarget,
  type NewIssue,
  type Priority,
} from './schemas'
import type { IssueFilters } from './filters'

const base = (workspaceId: string) => `/api/workspaces/${workspaceId}/issues`

/** The server returns at most this many issues per call; `total` says how many match. */
export const LIST_LIMIT = 500

export function listIssues(workspaceId: string, filters: IssueFilters, signal?: AbortSignal): Promise<IssueList> {
  const params = new URLSearchParams()
  filters.projects.forEach((id) => params.append('project', id))
  filters.statuses.forEach((statusId) => params.append('status', statusId))
  filters.priorities.forEach((priority) => params.append('priority', priority))
  filters.assignees.forEach((id) => params.append('assignee', id))
  if (filters.unassigned) {
    params.set('unassigned', 'true')
  }
  params.set('limit', String(LIST_LIMIT))
  return apiRequest(`${base(workspaceId)}?${params.toString()}`, { schema: issueListSchema, signal })
}

/** By the key people use, WEB-12. */
export function getIssueByKey(workspaceId: string, key: string, signal?: AbortSignal): Promise<Issue> {
  return apiRequest(`${base(workspaceId)}/key/${encodeURIComponent(key)}`, { schema: issueSchema, signal })
}

export function createIssue(workspaceId: string, issue: NewIssue): Promise<Issue> {
  return apiRequest(base(workspaceId), {
    method: 'POST',
    body: {
      projectId: issue.projectId,
      title: issue.title,
      description: issue.description,
      statusId: issue.statusId ?? undefined,
      priority: issue.priority,
      assignee: issue.assignee ?? undefined,
    },
    schema: issueSchema,
  })
}

export interface IssueChanges {
  title?: string
  description?: string
  statusId?: string
  priority?: Priority
}

export function updateIssue(workspaceId: string, issueId: string, changes: IssueChanges): Promise<Issue> {
  return apiRequest(`${base(workspaceId)}/${issueId}`, { method: 'PATCH', body: changes, schema: issueSchema })
}

/** A null {@code assignee} unassigns. */
export function assignIssue(workspaceId: string, issueId: string, assignee: AssigneeRef | null): Promise<Issue> {
  return apiRequest(`${base(workspaceId)}/${issueId}/assignee`, {
    method: 'PUT',
    body: { assignee },
    schema: issueSchema,
  })
}

export function moveIssue(workspaceId: string, issueId: string, target: MoveTarget): Promise<Issue> {
  return apiRequest(`${base(workspaceId)}/${issueId}/move`, {
    method: 'POST',
    body: {
      statusId: target.statusId,
      aboveId: target.aboveId ?? undefined,
      belowId: target.belowId ?? undefined,
    },
    schema: issueSchema,
  })
}

export function deleteIssue(workspaceId: string, issueId: string): Promise<void> {
  return apiRequest(`${base(workspaceId)}/${issueId}`, { method: 'DELETE', schema: z.undefined() })
}

export function listComments(workspaceId: string, issueId: string, signal?: AbortSignal): Promise<Comment[]> {
  return apiRequest(`${base(workspaceId)}/${issueId}/comments`, { schema: z.array(commentSchema), signal })
}

/** {@code attachmentIds} are files staged with {@link stageCommentAttachment}; they are sent only when there are some. */
export function addComment(
  workspaceId: string,
  issueId: string,
  body: string,
  attachmentIds: readonly string[] = [],
): Promise<Comment> {
  return apiRequest(`${base(workspaceId)}/${issueId}/comments`, {
    method: 'POST',
    body: attachmentIds.length === 0 ? { body } : { body, attachmentIds },
    schema: commentSchema,
  })
}

function fileForm(file: File): FormData {
  const form = new FormData()
  form.append('file', file)
  return form
}

/** The files attached to the issue itself (the files of comments come with the comments). */
export function listAttachments(workspaceId: string, issueId: string, signal?: AbortSignal): Promise<Attachment[]> {
  return apiRequest(`${base(workspaceId)}/${issueId}/attachments`, { schema: z.array(attachmentSchema), signal })
}

/** Attaches a file to the issue. */
export function uploadAttachment(workspaceId: string, issueId: string, file: File): Promise<Attachment> {
  return apiRequest(`${base(workspaceId)}/${issueId}/attachments`, {
    method: 'POST',
    body: fileForm(file),
    schema: attachmentSchema,
  })
}

/** Uploads a file for a comment that is not written yet; the comment then names it in `attachmentIds`. */
export function stageCommentAttachment(workspaceId: string, issueId: string, file: File): Promise<Attachment> {
  return apiRequest(`${base(workspaceId)}/${issueId}/comments/attachments`, {
    method: 'POST',
    body: fileForm(file),
    schema: attachmentSchema,
  })
}

export function deleteAttachment(workspaceId: string, issueId: string, attachmentId: string): Promise<void> {
  return apiRequest(`${base(workspaceId)}/${issueId}/attachments/${attachmentId}`, {
    method: 'DELETE',
    schema: z.undefined(),
  })
}
