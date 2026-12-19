import { PanelLeft, X } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'

export type SidebarSection = { heading?: string; items: ReactNode }

/**
 * The sidebar's frame: a header row (the workspace switcher) with the collapse button, or the close button when it is
 * shown as a drawer; the "Main" navigation in sections; a footer. It scrolls on its own. Knows no feature: the
 * entries are given.
 */
export function Sidebar({
  header,
  sections,
  footer,
  collapsed = false,
  onToggleCollapsed,
  onClose,
}: {
  header: ReactNode
  sections: SidebarSection[]
  footer?: ReactNode
  collapsed?: boolean
  /** Shown as "Collapse sidebar" / "Expand sidebar" when given. */
  onToggleCollapsed?: () => void
  /** Shown as "Close menu" when given (the drawer on a phone). */
  onClose?: () => void
}) {
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <div data-slot="sidebar" className="flex h-full min-h-0 flex-col">
      <div className={cn('flex h-12 shrink-0 items-center gap-1 px-2', collapsed && 'flex-col justify-center gap-1 h-auto py-2')}>
        <div className={cn('min-w-0', !collapsed && 'flex-1')}>{header}</div>
        {onClose !== undefined && (
          <Button variant="subtle" size="icon-sm" aria-label="Close menu" onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        )}
        {onToggleCollapsed !== undefined && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="subtle" size="icon-sm" aria-label={toggleLabel} onClick={onToggleCollapsed}>
                <PanelLeft aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{toggleLabel}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <nav
        aria-label="Main"
        className={cn('relative flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-2', collapsed && 'items-center')}
      >
        {sections.map((section, index) => (
          <Fragment key={section.heading ?? index}>
            {section.heading !== undefined &&
              (collapsed ? (
                <div role="separator" className="my-2 h-px w-6 shrink-0 bg-border" />
              ) : (
                <div className="px-2 pt-4 pb-1 text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                  {section.heading}
                </div>
              ))}
            {section.items}
          </Fragment>
        ))}
      </nav>
      {footer !== undefined && !collapsed && <div className="shrink-0 p-2">{footer}</div>}
    </div>
  )
}
