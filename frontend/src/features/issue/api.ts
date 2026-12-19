import { apiRequest, apiSend } from '@/shared/api/client'
import { issueQuery, type IssueFilterValues, type IssueScope } from './filters'
import {
  issueDetailsSchema,
  issueListSchema,
  issueSchema,
  type Issue,
  type IssueChanges,
  type IssueDetails,
  type IssueList,
  type NewIssue,
} from './schemas'

const base = (workspaceId: string) => `/api/workspaces/${encodeURIComponent(workspaceId)}/issues`
const one = (workspaceId: string, key: string) => `${base(workspaceId)}/${encodeURIComponent(key)}`

export function fetchIssues(workspaceId: string, scope: IssueScope, filters: IssueFilterValues): Promise<IssueList> {
  return apiRequest(base(workspaceId) + issueQuery(scope, filters), issueListSchema)
}

export function fetchIssue(workspaceId: string, key: string): Promise<IssueDetails> {
  return apiRequest(one(workspaceId, key), issueDetailsSchema)
}

export function createIssue(workspaceId: string, issue: NewIssue): Promise<Issue> {
  return apiRequest(base(workspaceId), issueSchema, { method: 'POST', body: issue })
}

export function editIssue(workspaceId: string, key: string, changes: IssueChanges): Promise<Issue> {
  return apiRequest(one(workspaceId, key), issueSchema, { method: 'PATCH', body: changes })
}

export function deleteIssue(workspaceId: string, key: string): Promise<void> {
  return apiSend(one(workspaceId, key), { method: 'DELETE' })
}
