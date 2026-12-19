import { NavLink } from 'react-router'

/** An entry below a `NavItem` (a project under Projects): a name and a short code at the end. Marked on its page. */
export function NavSubItem({ to, label, code }: { to: string; label: string; code: string }) {
  return (
    <NavLink
      to={to}
      data-slot="nav-sub-item"
      className="flex h-8 min-w-0 shrink-0 items-center gap-2 rounded-sm pr-2 pl-8 text-sm text-foreground outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring aria-[current=page]:bg-selected aria-[current=page]:font-semibold aria-[current=page]:text-selected-foreground"
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>{' '}
      <span className="font-mono text-xs font-normal text-muted-foreground">{code}</span>
    </NavLink>
  )
}
