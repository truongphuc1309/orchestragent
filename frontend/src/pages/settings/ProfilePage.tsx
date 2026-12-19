import { useMe } from '@/features/auth'
import { AvatarField, DeleteAccountSection, ProfileForm } from '@/features/profile'
import { ApiError } from '@/shared/api/errors'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

/** Settings > Profile: how the signed-in person appears to others (UI-SPEC 6.14). */
export function ProfilePage() {
  const me = useMe()
  return (
    <>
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
    </>
  )
}
