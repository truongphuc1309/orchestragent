import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'
import { CountBadge } from '@/shared/components/CountBadge'
import { cn } from '@/shared/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'

const BASE =
  'flex h-8 min-w-0 items-center gap-2 rounded-sm px-2 text-sm text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground'

/**
 * One entry of the sidebar. The current page is marked (`aria-current="page"`, also for pages below it, so
 * Settings stays marked on Settings > Members). A disabled entry is not a link: it can still be focused, and its
 * tooltip says it is coming soon. Collapsed, only the icon shows; the label stays as tooltip and accessible name.
 */
export function NavItem({
  to,
  icon: Icon,
  label,
  badge,
  badgeLabel,
  disabled = false,
  collapsed = false,
  end = false,
}: {
  to: string
  icon: LucideIcon
  label: string
  /** A count shown at the end (unread notifications); hidden at 0. */
  badge?: number
  /** What the count means, read with the label ("3 unread"). */
  badgeLabel?: string
  disabled?: boolean
  collapsed?: boolean
  /** Marked only on exactly this address, not on the pages below it. */
  end?: boolean
}) {
  const count = badge !== undefined && badge > 0 ? badge : null
  const name = count !== null && badgeLabel !== undefined ? `${label}, ${badgeLabel}` : label
  const content = (
    <>
      <Icon aria-hidden="true" />
      {collapsed ? (
        count !== null && <CountBadge count={count} className="absolute top-0.5 right-0.5 h-3.5 min-w-3.5 px-0.5 text-[10px]" />
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {count !== null && <CountBadge count={count} />}
        </>
      )}
    </>
  )
  const shape = cn(BASE, collapsed && 'relative size-8 justify-center px-0')

  const item = disabled ? (
    <span
      role="link"
      aria-disabled="true"
      aria-label={collapsed ? name : undefined}
      tabIndex={0}
      data-slot="nav-item"
      className={cn(shape, 'cursor-not-allowed opacity-55')}
    >
      {content}
    </span>
  ) : (
    <NavLink
      to={to}
      end={end}
      aria-label={collapsed ? name : undefined}
      data-slot="nav-item"
      // A string, not NavLink's function form: collapsed, the link is a Radix Slot child, and Slot joins class names as
      // strings (a function would end up as text). NavLink marks the current page with aria-current="page".
      className={cn(
        shape,
        'hover:bg-secondary aria-[current=page]:bg-selected aria-[current=page]:font-semibold aria-[current=page]:text-selected-foreground aria-[current=page]:[&_svg]:text-selected-foreground',
      )}
    >
      {content}
    </NavLink>
  )

  if (!disabled && !collapsed) return item
  return (
    <Tooltip>
      <TooltipTrigger asChild>{item}</TooltipTrigger>
      <TooltipContent side="right">{disabled ? (collapsed ? `${label}: coming soon` : 'Coming soon') : name}</TooltipContent>
    </Tooltip>
  )
}
