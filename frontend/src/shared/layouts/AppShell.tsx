import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { cn } from '@/shared/lib/utils'
import { Sheet, SheetContent, SheetTitle } from '@/shared/ui/sheet'

/**
 * The frame of every workspace page (UI-SPEC 5): sidebar on the left, top bar above the page. The window never
 * scrolls: the page area and the sidebar scroll on their own. Below 768 px the sidebar is a drawer opened from the top
 * bar; it closes with Escape, a tap outside, its close button, or when another page opens.
 */
export function AppShell({
  sidebar,
  topBar,
  collapsed = false,
  children,
}: {
  /** The sidebar; `closeDrawer` is given when it is drawn inside the drawer. */
  sidebar: (closeDrawer?: () => void) => ReactNode
  topBar: (openDrawer: () => void) => ReactNode
  collapsed?: boolean
  children: ReactNode
}) {
  const { pathname } = useLocation()
  // The drawer is open on the page it was opened on: choosing another page closes it without an effect.
  const [drawerPage, setDrawerPage] = useState<string | null>(null)
  const drawerOpen = drawerPage === pathname
  const closeDrawer = () => setDrawerPage(null)

  return (
    <div data-slot="app-shell" className="flex h-svh overflow-hidden bg-background">
      <aside
        className={cn('hidden shrink-0 border-r md:block', collapsed ? 'w-14' : 'w-60')}
        data-collapsed={collapsed || undefined}
      >
        {sidebar()}
      </aside>
      <Sheet open={drawerOpen} onOpenChange={(open) => setDrawerPage(open ? pathname : null)}>
        <SheetContent>
          <SheetTitle>Menu</SheetTitle>
          {sidebar(closeDrawer)}
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        {topBar(() => setDrawerPage(pathname))}
        <main className="relative min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
