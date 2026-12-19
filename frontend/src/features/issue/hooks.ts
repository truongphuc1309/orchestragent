import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useMe } from '@/features/auth'
import { projectsQueryKey, useProjects, type Project } from '@/features/project'
import { statusesQueryKey, useStatuses, type Status } from '@/features/status'
import { issuesQueryKey, overviewQueryKey, useMembers, type Member } from '@/features/workspace'
import { failureMessage } from '@/shared/api/failureMessage'
import { createIssue, deleteIssue, editIssue, fetchIssue, fetchIssues } from './api'
import { readFilters, writeFilters, type IssueFilterValues, type IssueScope } from './filters'
import type { IssueChanges, NewIssue } from './schemas'

const listsQueryKey = (workspaceId: string) => [...issuesQueryKey(workspaceId), 'list'] as const
const detailQueryKey = (workspaceId: string, key: string) => [...issuesQueryKey(workspaceId), 'detail', key] as const

/** One list. While other filters load, the list before them stays (`isPlaceholderData`). */
export function useIssues(workspaceId: string, scope: IssueScope, filters: IssueFilterValues, enabled: boolean) {
  return useQuery({
    queryKey: [...listsQueryKey(workspaceId), scope, filters],
    queryFn: () => fetchIssues(workspaceId, scope, filters),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useIssue(workspaceId: string, key: string) {
  return useQuery({ queryKey: detailQueryKey(workspaceId, key), queryFn: () => fetchIssue(workspaceId, key) })
}

/** The counts that a change of an issue also changes: of projects, of statuses, and of open issues in the overview. */
function refreshCounts(client: QueryClient, workspaceId: string) {
  return [projectsQueryKey(workspaceId), statusesQueryKey(workspaceId), overviewQueryKey(workspaceId)].map((queryKey) =>
    client.invalidateQueries({ queryKey }),
  )
}

async function refresh(client: QueryClient, workspaceId: string) {
  await Promise.all([
    client.invalidateQueries({ queryKey: issuesQueryKey(workspaceId) }),
    ...refreshCounts(client, workspaceId),
  ])
}

export function useCreateIssue(workspaceId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (issue: NewIssue) => createIssue(workspaceId, issue),
    onSuccess: () => void refresh(client, workspaceId),
  })
}

/**
 * Changes one issue from a row or its page. Nothing is shown before the server has it: a refused change leaves the old
 * value, with a message that says why. `change` answers whether it was saved, after the new values have been fetched.
 */
export function useEditIssue(workspaceId: string, key: string) {
  const client = useQueryClient()
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (changes: IssueChanges) => editIssue(workspaceId, key, changes),
    onSuccess: () => refresh(client, workspaceId),
  })
  async function change(changes: IssueChanges): Promise<boolean> {
    try {
      await mutateAsync(changes)
      return true
    } catch (error) {
      toast.error(failureMessage(error, `Could not change ${key}. Try again.`))
      return false
    }
  }
  return { change, pending: isPending }
}

/** The page of the deleted issue is still open when this ends, so its own query is left alone and only marked as old. */
export function useDeleteIssue(workspaceId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (key: string) => deleteIssue(workspaceId, key),
    onSuccess: async (_, key) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: detailQueryKey(workspaceId, key), refetchType: 'none' }),
        client.invalidateQueries({ queryKey: listsQueryKey(workspaceId) }),
        ...refreshCounts(client, workspaceId),
      ])
    },
  })
}

/** The filters kept in this browser under `key`, read once: mount the list again for another key. */
export function useStoredFilters(key: string): [IssueFilterValues, (filters: IssueFilterValues) => void] {
  const [filters, setFilters] = useState(() => readFilters(key))
  return [
    filters,
    (next) => {
      setFilters(next)
      writeFilters(key, next)
    },
  ]
}

/** What the fields of an issue offer. */
export type IssueChoices = {
  /** Active ones only: an issue cannot be created in an archived project. */
  projects: Project[]
  statuses: Status[]
  members: Member[]
  /** The signed-in person, for "Assign to me". */
  meId: string
}

/** The choices once all of them are there; `error` is the first thing that could not be loaded. */
export function useIssueChoices(workspaceId: string) {
  const projects = useProjects(workspaceId)
  const statuses = useStatuses(workspaceId)
  const members = useMembers(workspaceId)
  const me = useMe()
  const choices = useMemo<IssueChoices | undefined>(() => {
    if (projects.data === undefined || statuses.data === undefined || members.data === undefined || me.data === undefined) {
      return undefined
    }
    return {
      projects: projects.data.filter((project) => !project.archived),
      statuses: statuses.data,
      members: members.data,
      meId: me.data.id,
    }
  }, [projects.data, statuses.data, members.data, me.data])
  const queries = [projects, statuses, members, me]
  return {
    choices,
    error: choices === undefined ? (queries.find((query) => query.isError)?.error ?? null) : null,
    retry: () => queries.filter((query) => query.isError).forEach((query) => void query.refetch()),
  }
}
