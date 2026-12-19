import { Info, ListChecks, UserRound, UsersRound } from 'lucide-react'
import { Outlet } from 'react-router'
import { NavItem } from './NavItem'

/** Settings pages: their menu on the left (on top on a phone), the page beside it. Links are relative to Settings. */
export function SettingsLayout() {
  return (
    <div className="flex flex-col gap-6 p-4 md:flex-row md:gap-8 md:p-6">
      <nav aria-label="Settings" className="flex shrink-0 flex-row flex-wrap gap-1 md:w-[180px] md:flex-col">
        <NavItem to="information" icon={Info} label="Information" />
        <NavItem to="members" icon={UsersRound} label="Members" />
        <NavItem to="statuses" icon={ListChecks} label="Statuses" disabled />
        <NavItem to="profile" icon={UserRound} label="Profile" />
      </nav>
      <div className="flex min-w-0 max-w-[960px] flex-1 flex-col gap-6">
        <Outlet />
      </div>
    </div>
  )
}
