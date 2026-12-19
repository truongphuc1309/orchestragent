import { ChevronDown, LogOut, Moon, Settings, Sun, UserRound } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Lozenge } from '@/shared/components/Lozenge'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { useTheme } from '@/shared/theme/useTheme'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { useMe, useSignOut } from '../hooks'

/**
 * The avatar at the top right (canvas page 11): who is signed in, their role in the open workspace, Profile,
 * Settings, the other theme and Sign out. The workspace part comes as props, so `auth` knows nothing of workspaces.
 * Draws nothing until the session is known.
 */
export function AccountMenu({
  workspaceName,
  roleLabel,
  profileHref,
  settingsHref,
}: {
  workspaceName: string
  /** "Owner", "Admin" or "Member". */
  roleLabel: string
  profileHref: string
  settingsHref: string
}) {
  const me = useMe()
  const signOut = useSignOut()
  const { resolved, setTheme } = useTheme()
  if (!me.data) return null
  const { displayName, email, avatarUrl } = me.data
  const dark = resolved === 'dark'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="subtle" aria-label="Account menu" className="gap-1 px-1">
          <UserAvatar name={displayName} imageUrl={avatarUrl} size={28} />
          <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="flex items-center gap-3 px-3 pt-2 pb-2">
          <UserAvatar name={displayName} imageUrl={avatarUrl} size={36} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2 px-3 pb-2 text-xs text-muted-foreground">
          <Lozenge>{roleLabel}</Lozenge>
          <span className="truncate">{workspaceName} workspace</span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={profileHref}>
            <UserRound aria-hidden="true" />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={settingsHref}>
            <Settings aria-hidden="true" />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setTheme(dark ? 'light' : 'dark')}>
          {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          {dark ? 'Light theme' : 'Dark theme'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signOut.isPending}
          onSelect={() =>
            signOut.mutate(undefined, { onError: () => toast.error('Could not sign out. Try again in a moment.') })
          }
        >
          <LogOut aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
