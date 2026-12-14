import { z } from 'zod'

/** A computer connected to the signed-in person's account with `orchestragent login` (`GET /api/me/machines`). */
export const machineSchema = z.object({
  id: z.uuid(),
  machineId: z.uuid(),
  hostname: z.string(),
  os: z.string(),
  cliVersion: z.string(),
  connectedAt: z.iso.datetime({ offset: true }),
  lastSeenAt: z.iso.datetime({ offset: true }),
})
export type Machine = z.infer<typeof machineSchema>

export const machinesSchema = z.array(machineSchema)
