import { CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

type NoticeTone = 'info' | 'success' | 'warning' | 'danger'

const LOOK: Record<NoticeTone, { className: string; icon: LucideIcon }> = {
  info: { className: 'bg-info-subtle text-info', icon: Info },
  success: { className: 'bg-success-subtle text-success', icon: CircleCheck },
  warning: { className: 'bg-warning-subtle text-warning', icon: TriangleAlert },
  danger: { className: 'bg-danger-subtle text-danger', icon: TriangleAlert },
}

/** Inline message panel ("Could not load issues." + Try again). Danger and warning are announced as alerts. */
export function Notice({
  tone = 'info',
  action,
  className,
  children,
}: {
  tone?: NoticeTone
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const { className: look, icon: Icon } = LOOK[tone]
  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      data-tone={tone}
      className={cn('flex items-start gap-2 rounded-md px-3 py-2', look, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  )
}
