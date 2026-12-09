import { cn } from '@/shared/lib/utils'

/** Round count next to a navigation entry (unread inbox items). Nothing for zero; "99+" past 99. */
export function CountBadge({ count, label, className }: { count: number; label?: string; className?: string }) {
  if (count <= 0) return null
  const text = count > 99 ? '99+' : String(count)
  return (
    <span
      aria-label={label ? `${count} ${label}` : undefined}
      className={cn(
        'inline-flex h-4 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-2xs font-bold text-primary-foreground',
        className,
      )}
    >
      {text}
    </span>
  )
}
