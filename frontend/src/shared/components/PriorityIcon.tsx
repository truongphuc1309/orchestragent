import { ChevronDown, ChevronsUp, CircleAlert, Equal, Minus, type LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { priorityLabel, type Priority } from '@constants/priority'

const LOOK: Record<Priority, { icon: LucideIcon; color: string }> = {
  urgent: { icon: CircleAlert, color: 'text-priority-urgent' },
  high: { icon: ChevronsUp, color: 'text-priority-high' },
  medium: { icon: Equal, color: 'text-priority-medium' },
  low: { icon: ChevronDown, color: 'text-priority-low' },
  none: { icon: Minus, color: 'text-priority-none' },
}

/** Coloured priority icon; the label is shown with `showLabel`, otherwise read by screen readers only. */
export function PriorityIcon({
  priority,
  showLabel = false,
  className,
}: {
  priority: Priority
  showLabel?: boolean
  className?: string
}) {
  const { icon: Icon, color } = LOOK[priority]
  const label = priorityLabel(priority)
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap', className)} title={`Priority: ${label}`}>
      <Icon className={cn('size-4 shrink-0', color)} aria-hidden="true" />
      {showLabel ? <span>{label}</span> : <span className="sr-only">Priority: {label}</span>}
    </span>
  )
}
