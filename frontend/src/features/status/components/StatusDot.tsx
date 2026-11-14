import { cn } from '@/shared/lib/utils'
import { STATUS_PALETTE } from '../palette'
import type { StatusColor } from '../schemas'

/** A small solid circle in a status colour, for menus where a whole lozenge is too much. */
export function StatusDot({ color, className }: { color: StatusColor; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', STATUS_PALETTE[color].dot, className)} />
}
