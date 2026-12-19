import { z } from 'zod'

/** The signed-in person (`GET /api/me`). */
export const meSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  displayName: z.string(),
  bio: z.string(),
  /** The uploaded picture on our own server, or null: then the web app draws two letters of the name. */
  avatarUrl: z.string().startsWith('/api/').nullable(),
})
export type Me = z.infer<typeof meSchema>

export const deviceRequestStateSchema = z.enum(['pending', 'approved', 'denied'])
export type DeviceRequestState = z.infer<typeof deviceRequestStateSchema>

/** A connection request of `orchestragent login`, as the approval page shows it. It never holds a credential. */
export const deviceRequestSchema = z.object({
  userCode: z.string(),
  hostname: z.string(),
  os: z.string(),
  cliVersion: z.string(),
  ipAddress: z.string(),
  state: deviceRequestStateSchema,
  expiresAt: z.iso.datetime({ offset: true }),
})
export type DeviceRequest = z.infer<typeof deviceRequestSchema>
