import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addComment,
  assignIssue,
  createIssue,
  deleteAttachment,
  deleteIssue,
  getIssueByKey,
  listAttachments,
  listComments,
  listIssues,
  moveIssue,
  stageCommentAttachment,
  updateIssue,
  uploadAttachment,
  type IssueChanges,
} from './api'
import { applyMove } from './board'
import type { IssueFilters } from './filters'
import { statusKeys } from '@/features/status/keys'
import type { Status } from '@/features/status/schemas'
import type { AssigneeRef, Issue, IssueList, MoveTarget, NewIssue } from './schemas'

/** Every key contains the workspace ID, so issues of two workspaces never share cache entries. */
export const issueKeys = {
  all: (workspaceId: string) => ['workspaces', workspaceId, 'issues'] as const,
  list: (workspaceId: string, filters: IssueFilters) => [...issueKeys.all(workspaceId), 'list', filters] as const,
  details: (workspaceId: string) => [...issueKeys.all(workspaceId), 'detail'] as const,
  lists: (workspaceId: string) => [...issueKeys.all(workspaceId), 'list'] as const,
  detail: (workspaceId: string, key: string | null) => [...issueKeys.all(workspaceId), 'detail', key] as const,
  comments: (workspaceId: string, issueId: string) => [...issueKeys.all(workspaceId), 'comments', issueId] as const,
  /** The files of every issue: what an {@code issue.updated} event refreshes (a file was added or removed). */
  allAttachments: (workspaceId: string) => [...issueKeys.all(workspaceId), 'attachments'] as const,
  attachments: (workspaceId: string, issueId: string) => [...issueKeys.allAttachments(workspaceId), issueId] as const,
}

/** {@code enabled} is false while something the request depends on (the statuses of the filter) is not known yet. */
export function useIssues(workspaceId: string, filters: IssueFilters, enabled = true) {
  return useQuery({
    queryKey: issueKeys.list(workspaceId, filters),
    queryFn: ({ signal }) => listIssues(workspaceId, filters, signal),
    enabled,
  })
}

/** {@code key} (WEB-12) is null when the URL does not hold a valid issue key; nothing is requested then. */
export function useIssue(workspaceId: string, key: string | null) {
  return useQuery({
    queryKey: issueKeys.detail(workspaceId, key),
    queryFn: ({ signal }) => getIssueByKey(workspaceId, key ?? '', signal),
    enabled: key !== null,
    // A missing issue will not appear by asking again.
    retry: false,
  })
}

export function useCreateIssue(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (issue: NewIssue) => createIssue(workspaceId, issue),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: issueKeys.lists(workspaceId) }),
  })
}

/** After the server confirms an edit: show the fresh issue on its page and refresh the lists. */
function useSyncIssue(workspaceId: string) {
  const queryClient = useQueryClient()
  return (issue: Issue) => {
    queryClient.setQueryData(issueKeys.detail(workspaceId, issue.key), issue)
    return queryClient.invalidateQueries({ queryKey: issueKeys.lists(workspaceId) })
  }
}

export function useUpdateIssue(workspaceId: string) {
  const sync = useSyncIssue(workspaceId)
  return useMutation({
    mutationFn: ({ issueId, changes }: { issueId: string; changes: IssueChanges }) =>
      updateIssue(workspaceId, issueId, changes),
    onSuccess: sync,
  })
}

export function useAssignIssue(workspaceId: string) {
  const sync = useSyncIssue(workspaceId)
  return useMutation({
    mutationFn: ({ issueId, assignee }: { issueId: string; assignee: AssigneeRef | null }) =>
      assignIssue(workspaceId, issueId, assignee),
    onSuccess: sync,
  })
}

/**
 * Dragging on the board feels instant: the card moves in every cached list at once, and the server's answer
 * (or an error, which puts everything back) arrives afterwards.
 */
export function useMoveIssue(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ issueId, target }: { issueId: string; target: MoveTarget }) => moveIssue(workspaceId, issueId, target),
    onMutate: async ({ issueId, target }) => {
      await queryClient.cancelQueries({ queryKey: issueKeys.lists(workspaceId) })
      const before = queryClient.getQueriesData<IssueList>({ queryKey: issueKeys.lists(workspaceId) })
      // The board is only shown once the statuses are loaded, so they are in the cache; they name the new status.
      const statuses = queryClient.getQueryData<Status[]>(statusKeys.all(workspaceId)) ?? []
      queryClient.setQueriesData<IssueList>({ queryKey: issueKeys.lists(workspaceId) }, (list) =>
        list === undefined ? list : { ...list, items: applyMove(list.items, issueId, target, statuses) },
      )
      return { before }
    },
    onError: (_error, _variables, context) => {
      context?.before.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: issueKeys.all(workspaceId) }),
  })
}

export function useDeleteIssue(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (issueId: string) => deleteIssue(workspaceId, issueId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: issueKeys.lists(workspaceId) }),
  })
}

export function useComments(workspaceId: string, issueId: string) {
  return useQuery({
    queryKey: issueKeys.comments(workspaceId, issueId),
    queryFn: ({ signal }) => listComments(workspaceId, issueId, signal),
  })
}

export function useAddComment(workspaceId: string, issueId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ body, attachmentIds }: { body: string; attachmentIds: readonly string[] }) =>
      addComment(workspaceId, issueId, body, attachmentIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: issueKeys.comments(workspaceId, issueId) }),
  })
}

/** The files attached to the issue itself. */
export function useAttachments(workspaceId: string, issueId: string) {
  return useQuery({
    queryKey: issueKeys.attachments(workspaceId, issueId),
    queryFn: ({ signal }) => listAttachments(workspaceId, issueId, signal),
  })
}

export function useUploadAttachment(workspaceId: string, issueId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => uploadAttachment(workspaceId, issueId, file),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: issueKeys.attachments(workspaceId, issueId) }),
  })
}

/** A file of the issue or of one of its comments: both lists are fetched again. */
export function useDeleteAttachment(workspaceId: string, issueId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (attachmentId: string) => deleteAttachment(workspaceId, issueId, attachmentId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: issueKeys.attachments(workspaceId, issueId) }),
        queryClient.invalidateQueries({ queryKey: issueKeys.comments(workspaceId, issueId) }),
      ]),
  })
}

/**
 * Staging a file for a comment that is not written yet, and taking it out again. The server's lists do not show
 * a staged file, so nothing is refreshed.
 */
export function useStagedAttachments(workspaceId: string, issueId: string) {
  return {
    stage: (file: File) => stageCommentAttachment(workspaceId, issueId, file),
    discard: (attachmentId: string) => deleteAttachment(workspaceId, issueId, attachmentId),
  }
}
