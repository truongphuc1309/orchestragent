import { LogOut, UserRound } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { useMe, useSignOut } from '../hooks'

/** The avatar at the top right: who is signed in, "Profile" and "Sign out". Draws nothing until the session is known. */
export function AccountMenu() {
  const me = useMe()
  const signOut = useSignOut()
  if (!me.data) return null
  const { displayName, email, avatarUrl } = me.data

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="subtle" size="icon" aria-label={`Account: ${displayName}`}>
          <UserAvatar name={displayName} imageUrl={avatarUrl} size={24} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
        <div className="px-3 pb-2">
          <p className="truncate font-semibold">{displayName}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <UserRound aria-hidden="true" />
            Profile
          </Link>
        </DropdownMenuItem>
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
