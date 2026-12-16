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
