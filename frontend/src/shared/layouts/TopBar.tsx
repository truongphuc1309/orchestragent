import { ChevronRight, Menu, Moon, Plus, Search, Sun } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Kbd } from '@/shared/components/Kbd'
import { useTheme } from '@/shared/theme/useTheme'
import { Button } from '@/shared/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'

/** One step of the breadcrumb; with `to` it leads there. */
export type Crumb = string | { label: string; to: string }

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
 * The bar above every workspace page: the menu button (phones only), where the person is, search (shown, not usable until it
 * exists), "Create issue", the theme switch and the account menu given by the caller.
 */
export function TopBar({
  breadcrumb,
  onOpenMenu,
  onCreateIssue,
  account,
}: {
  /** From the area to the page: ["Settings", "Members"]. */
  breadcrumb: Crumb[]
  onOpenMenu: () => void
  onCreateIssue: () => void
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
            const label = typeof part === 'string' ? part : part.label
            return (
              <Fragment key={label}>
                {index > 0 && <ChevronRight aria-hidden="true" className="hidden size-3.5 shrink-0 text-muted-foreground md:block" />}
                <li
                  aria-current={last ? 'page' : undefined}
                  className={last ? 'truncate font-semibold' : 'hidden truncate text-muted-foreground md:block'}
                >
                  {typeof part === 'string' ? (
                    part
                  ) : (
                    <Link to={part.to} className="rounded-sm outline-none hover:underline focus-visible:outline-2 focus-visible:outline-ring">
                      {part.label}
                    </Link>
                  )}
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
      {/* On phones only the plus sign shows. */}
      <Button variant="primary" aria-label="Create issue" title="Create issue (C)" className="px-2 md:px-3" onClick={onCreateIssue}>
        <Plus aria-hidden="true" />
        <span className="hidden md:inline">Create issue</span>
      </Button>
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
