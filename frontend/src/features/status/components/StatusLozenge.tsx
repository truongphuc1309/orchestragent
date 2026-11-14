import { Badge } from '@/shared/ui/badge'
import { cn } from '@/shared/lib/utils'
import { STATUS_PALETTE } from '../palette'
import type { StatusRef } from '../schemas'

/** The status as a Jira-style lozenge, in the colour the workspace chose for it. */
export function StatusLozenge({ status, className }: { status: StatusRef; className?: string }) {
  return <Badge className={cn(STATUS_PALETTE[status.color].lozenge, className)}>{status.name}</Badge>
}
