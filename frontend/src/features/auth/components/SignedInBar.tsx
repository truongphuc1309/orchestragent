import { toast } from 'sonner'
import { Logo } from '@/shared/layouts/Logo'
import { Button } from '@/shared/ui/button'
import { useMe, useSignOut } from '../hooks'

/**
 * The bar of the pages outside a workspace (onboarding, invitation, workspace not found): the logo, the email the
 * person is signed in with, and Sign out, so a person on the wrong account can see it and change.
 */
export function SignedInBar() {
  const me = useMe()
  const signOut = useSignOut()
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b bg-background px-4">
      <Logo />
      {me.data !== undefined && (
        <div className="flex min-w-0 items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">
            Signed in as <span className="font-semibold text-foreground">{me.data.email}</span>
          </span>
          <Button
            size="sm"
            loading={signOut.isPending}
            onClick={() =>
              signOut.mutate(undefined, { onError: () => toast.error('Could not sign out. Try again in a moment.') })
            }
          >
            Sign out
          </Button>
        </div>
      )}
    </header>
  )
}
