/** Every key contains the workspace ID, so statuses of two workspaces never share a cache entry. */
export const statusKeys = {
  all: (workspaceId: string) => ['workspaces', workspaceId, 'statuses'] as const,
}
