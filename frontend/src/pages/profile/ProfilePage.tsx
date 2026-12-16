import { Link } from 'react-router'
import { AccountMenu, useMe } from '@/features/auth'
import { AvatarField, DeleteAccountSection, ProfileForm } from '@/features/profile'
import { ApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Logo } from '@/shared/layouts/Logo'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/**
 * `/profile`: how the signed-in person appears to others. Temporary address until workspaces exist: UI-SPEC 6.14 puts
 * this page in a workspace's settings.
 */
export function ProfilePage() {
  const me = useMe()
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between border-b px-4">
        <Link to="/" aria-label="Start page">
          <Logo />
        </Link>
        <AccountMenu />
      </header>
      <main className="flex w-full max-w-[768px] flex-col gap-6 p-6">
        <h1 className="text-2xl leading-7 font-semibold">Profile</h1>
        {me.data !== undefined ? (
          <>
            <div className="flex flex-col gap-4 rounded-md border bg-card p-6">
              <AvatarField me={me.data} />
              <ProfileForm me={me.data} />
            </div>
            <DeleteAccountSection />
          </>
        ) : me.isPending ? (
          <div role="status" aria-label="Loading your profile" className="flex flex-col gap-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-8" />
            <Skeleton className="h-24" />
          </div>
        ) : (
          <Notice
            tone="danger"
            action={
              <Button size="sm" onClick={() => void me.refetch()}>
                Try again
              </Button>
            }
          >
            {me.error instanceof ApiError && me.error.retryable
              ? 'Orchestragent is temporarily unavailable. Try again in a moment.'
              : 'Could not load your profile.'}
          </Notice>
        )}
      </main>
    </div>
  )
}
