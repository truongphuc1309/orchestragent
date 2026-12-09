import type { LucideIcon } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

/** Centered icon, one line and an optional action ("No issues yet" + Create issue). */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 py-4 text-center', className)}>
      <Icon className="size-12 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
      <p>{title}</p>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      {action}
    </div>
  )
}
