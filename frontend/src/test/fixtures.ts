import type { User } from '@/features/auth/schemas'
import type { Task, TaskMessage } from '@/features/task/schemas'
import type { Agent, Runtime, Skill } from '@/features/agent/schemas'
import type { Attachment, Comment, Issue } from '@/features/issue/schemas'
import type { Project } from '@/features/project/schemas'
import type { Status, StatusRef } from '@/features/status/schemas'
import type { Invitation, Member, Workspace } from '@/features/workspace/schemas'

/** Sample API data shared by the tests. IDs are fixed so assertions stay readable. */
export const ADA: User = {
  id: '0198f1c0-0000-7000-8000-000000000001',
  email: 'ada@example.com',
  name: 'ada',
  bio: '',
  avatarUrl: null,
}

export const ACME: Workspace = {
  id: '0198f1c0-0000-7000-8000-0000000000a1',
  name: 'Acme',
  slug: 'acme',
  role: 'owner',
  createdAt: '2026-01-01T10:00:00Z',
}

export const GLOBEX: Workspace = {
  id: '0198f1c0-0000-7000-8000-0000000000a2',
  name: 'Globex',
  slug: 'globex',
  role: 'member',
  createdAt: '2026-01-02T10:00:00Z',
}

export function member(overrides: Partial<Member> & Pick<Member, 'userId' | 'name'>): Member {
  return {
    email: `${overrides.name.toLowerCase()}@example.com`,
    avatarUrl: null,
    role: 'member',
    joinedAt: '2026-01-01T10:00:00Z',
    ...overrides,
  }
}

export function invitation(overrides: Partial<Invitation> & Pick<Invitation, 'id'>): Invitation {
  return {
    workspaceId: ACME.id,
    workspaceName: ACME.name,
    email: 'ivy@example.com',
    role: 'member',
    invitedByName: 'ada',
    createdAt: '2026-01-03T10:00:00Z',
    ...overrides,
  }
}

export const MIA = { userId: '0198f1c0-0000-7000-8000-000000000002', name: 'Mia' }

export function projectId(n: number): string {
  return `0198f1c0-0000-7000-8000-0000000005${String(n).padStart(2, '0')}`
}

export function project(overrides: Partial<Project> & Pick<Project, 'key' | 'name'>): Project {
  return {
    id: projectId(1),
    description: '',
    createdById: ADA.id,
    createdByName: ADA.name,
    archived: false,
    archivedAt: null,
    createdAt: '2026-01-03T10:00:00Z',
    updatedAt: '2026-01-03T10:00:00Z',
    ...overrides,
  }
}

/** The project the sample issues are in, unless a test says otherwise: their keys are ACM-1, ACM-2... */
export const ACM_PROJECT: Project = project({ id: projectId(1), key: 'ACM', name: 'Acme app' })

export function statusId(n: number): string {
  return `0198f1c0-0000-7000-8000-0000000007${String(n).padStart(2, '0')}`
}

export function status(overrides: Partial<Status> & Pick<Status, 'id' | 'name'>): Status {
  return { color: 'gray', category: 'todo', issueCount: 0, ...overrides }
}

/** What a status looks like inside an issue: without the count. */
export function statusRef({ id, name, color, category }: Status): StatusRef {
  return { id, name, color, category }
}

/** The three statuses every workspace starts with, in board order. */
export const TODO: Status = status({ id: statusId(1), name: 'To do', color: 'gray', category: 'todo' })
export const IN_PROGRESS: Status = status({ id: statusId(2), name: 'In Progress', color: 'blue', category: 'in_progress' })
export const DONE: Status = status({ id: statusId(3), name: 'Done', color: 'green', category: 'done' })
export const DEFAULT_STATUSES: readonly Status[] = [TODO, IN_PROGRESS, DONE]

export function issue(overrides: Partial<Issue> & Pick<Issue, 'id' | 'number' | 'title'>): Issue {
  return {
    projectId: ACM_PROJECT.id,
    key: `${ACM_PROJECT.key}-${overrides.number}`,
    description: '',
    status: statusRef(TODO),
    attention: null,
    priority: 'none',
    assignee: null,
    creator: { type: 'member', id: ADA.id, name: ADA.name, avatarUrl: null },
    position: 1024,
    createdAt: '2026-01-04T10:00:00Z',
    updatedAt: '2026-01-04T10:00:00Z',
    ...overrides,
  }
}

export function issueId(n: number): string {
  return `0198f1c0-0000-7000-8000-0000000001${String(n).padStart(2, '0')}`
}

export function comment(overrides: Partial<Comment> & Pick<Comment, 'id' | 'issueId' | 'body'>): Comment {
  return {
    author: { type: 'member', id: ADA.id, name: ADA.name, avatarUrl: null },
    attachments: [],
    createdAt: '2026-01-05T10:00:00Z',
    ...overrides,
  }
}

export function attachmentId(n: number): string {
  return `0198f1c0-0000-7000-8000-00000008${String(n).padStart(4, '0')}`
}

/** A file attached to issue {@code issueId}; its address is the server's download address. */
export function attachment(
  overrides: Partial<Attachment> & Pick<Attachment, 'id' | 'fileName'> & { issueId?: string },
): Attachment {
  const { issueId: issue = issueId(7), ...rest } = overrides
  return {
    sizeBytes: 2048,
    url: `/api/workspaces/${ACME.id}/issues/${issue}/attachments/${overrides.id}/content`,
    uploader: { type: 'member', id: ADA.id, name: ADA.name, avatarUrl: null },
    createdAt: '2026-01-05T10:00:00Z',
    ...rest,
  }
}

export function runtimeId(n: number): string {
  return `0198f1c0-0000-7000-8000-0000000003${String(n).padStart(2, '0')}`
}

export function agentId(n: number): string {
  return `0198f1c0-0000-7000-8000-0000000004${String(n).padStart(2, '0')}`
}

export function runtime(overrides: Partial<Runtime> & Pick<Runtime, 'id'>): Runtime {
  return {
    ownerId: ADA.id,
    ownerName: ADA.name,
    deviceName: "Ada's laptop",
    provider: 'claude',
    providerVersion: '1.0.0',
    status: 'online',
    lastHeartbeatAt: new Date().toISOString(),
    ...overrides,
  }
}

export function agent(overrides: Partial<Agent> & Pick<Agent, 'id' | 'name'>): Agent {
  return {
    instructions: 'Write clean code.',
    model: null,
    effort: null,
    permissionMode: null,
    avatarUrl: null,
    skillCount: 0,
    runtime: { id: runtimeId(1), deviceName: "Ada's laptop", provider: 'claude', status: 'online' },
    createdById: ADA.id,
    createdByName: ADA.name,
    archived: false,
    archivedAt: null,
    createdAt: '2026-01-06T10:00:00Z',
    ...overrides,
  }
}

export function skillId(n: number): string {
  return `0198f1c0-0000-7000-8000-0000000006${String(n).padStart(2, '0')}`
}

/** The SKILL.md text of a skill with this name and description. */
export function skillText(name: string, description: string, body = '# Steps\n\nDo it well.\n'): string {
  return ['---', `name: ${name}`, `description: ${description}`, '---', '', body].join('\n')
}

export function skill(overrides: Partial<Skill> & Pick<Skill, 'id' | 'name'>): Skill {
  const description = overrides.description ?? `Does ${overrides.name}`
  return {
    description,
    content: skillText(overrides.name, description),
    updatedAt: '2026-01-09T10:00:00Z',
    ...overrides,
  }
}

export function taskId(n: number): string {
  return `0198f1c0-0000-7000-8000-0000000005${String(n).padStart(2, '0')}`
}

export function task(overrides: Partial<Task> & Pick<Task, 'id' | 'issueId'>): Task {
  return {
    agentId: agentId(1),
    agentName: 'Builder',
    runtime: { id: runtimeId(1), deviceName: "Ada's laptop", provider: 'claude', status: 'online' },
    trigger: 'assigned',
    status: 'queued',
    attempt: 1,
    error: null,
    failureReason: null,
    inputTokens: null,
    outputTokens: null,
    costUsd: null,
    createdAt: '2026-01-08T10:00:00Z',
    startedAt: null,
    finishedAt: null,
    ...overrides,
  }
}

export function taskMessage(seq: number, type: TaskMessage['type'], content: string): TaskMessage {
  return { seq, type, content, createdAt: '2026-01-08T10:00:05Z' }
}
