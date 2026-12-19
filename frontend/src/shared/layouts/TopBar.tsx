import { ChevronRight, Menu, Moon, Plus, Search, Sun } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Kbd } from '@/shared/components/Kbd'
import { useTheme } from '@/shared/theme/useTheme'
import { Button } from '@/shared/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'

/** Shown but not usable yet: focusable, nothing happens, the tooltip says why. */
function Unavailable({ tip, children }: { tip: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  )
}

/**
 * The bar above every workspace page: the menu button (phones only), where the person is, search and "Create issue"
 * (shown, not usable until those features exist), the theme switch and the account menu given by the caller.
 */
export function TopBar({
  breadcrumb,
  onOpenMenu,
  account,
}: {
  /** From the area to the page: ["Settings", "Members"]. */
  breadcrumb: string[]
  onOpenMenu: () => void
  account: ReactNode
}) {
  const { resolved, setTheme } = useTheme()
  const ignore = (event: { preventDefault: () => void }) => event.preventDefault()
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3 md:px-4">
      <Button variant="subtle" size="icon" aria-label="Open menu" className="md:hidden" onClick={onOpenMenu}>
        <Menu aria-hidden="true" />
      </Button>
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-2">
          {breadcrumb.map((part, index) => {
            const last = index === breadcrumb.length - 1
            return (
              <Fragment key={part}>
                {index > 0 && <ChevronRight aria-hidden="true" className="hidden size-3.5 shrink-0 text-muted-foreground md:block" />}
                <li
                  aria-current={last ? 'page' : undefined}
                  className={last ? 'truncate font-semibold' : 'hidden truncate text-muted-foreground md:block'}
                >
                  {part}
                </li>
              </Fragment>
            )
          })}
        </ol>
      </nav>
      <Unavailable tip="Search is coming soon">
        <button
          type="button"
          aria-disabled="true"
          onClick={ignore}
          className="hidden h-7 w-[260px] cursor-not-allowed items-center gap-2 rounded-sm border bg-background px-2 text-sm text-muted-foreground opacity-55 outline-none focus-visible:outline-2 focus-visible:outline-ring md:flex"
        >
          <Search aria-hidden="true" className="size-3.5" />
          <span className="flex-1 text-left">Search</span>
          <Kbd>/</Kbd>
        </button>
      </Unavailable>
      <Unavailable tip="Issues are coming soon">
        <Button
          variant="primary"
          aria-disabled="true"
          onClick={ignore}
          className="hidden cursor-not-allowed opacity-55 md:inline-flex"
        >
          <Plus aria-hidden="true" />
          Create issue
        </Button>
      </Unavailable>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="subtle"
            size="icon"
            aria-label="Switch theme"
            onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
          >
            {resolved === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>Switch theme</TooltipContent>
      </Tooltip>
      {account}
    </header>
  )
}
