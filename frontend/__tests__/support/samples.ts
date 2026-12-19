/** Sample data shaped like the server's answers. IDs are valid UUIDs, dates ISO 8601. */
export const SAMPLE_ME = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5a69',
  email: 'ana@acme.dev',
  displayName: 'Ana Silva',
  bio: 'Product manager',
  avatarUrl: '/api/users/0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5a69/avatar/0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5b01',
}

export const SAMPLE_DEVICE_REQUEST = {
  userCode: 'WDJB-MJHT',
  hostname: 'minh-workstation',
  os: 'Linux',
  cliVersion: '2.0.3',
  ipAddress: '203.0.113.7',
  state: 'pending',
  expiresAt: '2026-12-13T10:10:00Z',
}

export const SAMPLE_MACHINE = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5a70',
  machineId: '5b0c9e44-1f2a-4c3d-9e8f-0a1b2c3d4e5f',
  hostname: 'minh-workstation',
  os: 'Linux',
  cliVersion: '2.0.3',
  connectedAt: '2026-12-01T09:30:00Z',
  lastSeenAt: '2026-12-13T09:55:00Z',
}

export const OTHER_MACHINE = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b5a71',
  machineId: '6c1d0f55-2a3b-4d4e-8f90-1b2c3d4e5f60',
  hostname: 'ana-macbook',
  os: 'macOS',
  cliVersion: '2.0.1',
  connectedAt: '2026-11-02T14:00:00Z',
  lastSeenAt: '2026-11-20T08:00:00Z',
}

export const SAMPLE_WORKSPACE = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6a01',
  key: 'ACME',
  name: 'Acme',
  avatarUrl: null,
  role: 'owner',
  createdAt: '2026-11-03T09:00:00Z',
} as const

export const OTHER_WORKSPACE = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6a02',
  key: 'SN',
  name: 'Studio Nine',
  avatarUrl: '/api/workspaces/0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6a02/avatar/0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6a99',
  role: 'member',
  createdAt: '2026-10-01T09:00:00Z',
} as const

export const SAMPLE_MEMBER = {
  userId: SAMPLE_ME.id,
  displayName: 'Ana Silva',
  email: 'ana@acme.dev',
  avatarUrl: null,
  role: 'owner',
  joinedAt: '2026-11-03T09:00:00Z',
} as const

export const OTHER_MEMBER = {
  userId: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6b02',
  displayName: 'Lena Kowalski',
  email: 'lena@acme.dev',
  avatarUrl: null,
  role: 'member',
  joinedAt: '2026-11-10T09:00:00Z',
} as const

export const SAMPLE_INVITATION = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6c01',
  email: 'sam@acme.dev',
  role: 'member',
  sentAt: '2026-12-15T09:00:00Z',
  expiresAt: '2026-12-22T09:00:00Z',
  expired: false,
} as const

export const SAMPLE_INVITATION_PAGE = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b6c01',
  state: 'valid',
  workspaceId: SAMPLE_WORKSPACE.id,
  workspaceKey: 'ACME',
  workspaceName: 'Acme',
  workspaceAvatarUrl: null,
  memberCount: 12,
  inviterName: 'Ana Silva',
  role: 'member',
  invitedEmail: 'sam@acme.dev',
  yourEmail: 'sam@acme.dev',
  expiresAt: '2026-12-22T09:00:00Z',
} as const

export const SAMPLE_OVERVIEW = {
  members: 3,
  pendingInvitations: 1,
  projects: 0,
  archivedProjects: 0,
  openIssues: 0,
  agents: 0,
  machinesOnline: 0,
  owners: [{ id: SAMPLE_ME.id, displayName: 'Ana Silva', avatarUrl: null }],
}

export const SAMPLE_PROJECT = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b7a01',
  key: 'WEB',
  name: 'Website',
  description: 'The public site.',
  archived: false,
  issueCount: 0,
  createdAt: '2026-12-01T09:00:00Z',
}

export const ARCHIVED_PROJECT = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b7a02',
  key: 'LEG',
  name: 'Legacy Portal',
  description: '',
  archived: true,
  issueCount: 3,
  createdAt: '2026-11-05T09:00:00Z',
}

/** The three statuses every workspace starts with. */
export const SAMPLE_STATUSES = [
  { id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b8a01', name: 'To do', color: 'grey', category: 'todo', issueCount: 0 },
  { id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b8a02', name: 'In Progress', color: 'blue', category: 'in_progress', issueCount: 0 },
  { id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b8a03', name: 'Done', color: 'green', category: 'done', issueCount: 0 },
] as const

export const SAMPLE_PERSON = { type: 'person', id: SAMPLE_ME.id, name: 'Ana Silva', avatarUrl: null } as const

export const OTHER_PERSON = { type: 'person', id: OTHER_MEMBER.userId, name: 'Lena Kowalski', avatarUrl: null } as const

export const SAMPLE_ISSUE = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b9a01',
  key: 'WEB-12',
  title: 'Add dark mode',
  project: { key: 'WEB', name: 'Website', archived: false },
  status: { id: SAMPLE_STATUSES[0].id, name: 'To do', color: 'grey', category: 'todo' },
  priority: 'high',
  assignee: OTHER_PERSON,
  creator: SAMPLE_PERSON,
  createdAt: '2026-12-18T09:00:00Z',
  updatedAt: '2026-12-19T09:00:00Z',
} as const

/** A change of status made in the web app; tests spread it for other kinds. */
export const SAMPLE_ISSUE_EVENT = {
  id: '0193b9a2-7c1e-7d40-8a5e-2f1d3c4b9b01',
  kind: 'status',
  actor: SAMPLE_PERSON,
  source: 'web',
  statusFrom: 'To do',
  statusTo: 'Done',
  assigneeFrom: null,
  assigneeTo: null,
  createdAt: '2026-12-19T09:00:00Z',
} as const

/** What the fields of an issue offer in the sample workspace. */
export const SAMPLE_CHOICES = {
  projects: [SAMPLE_PROJECT],
  statuses: [...SAMPLE_STATUSES],
  members: [SAMPLE_MEMBER, OTHER_MEMBER],
  meId: SAMPLE_ME.id,
}
