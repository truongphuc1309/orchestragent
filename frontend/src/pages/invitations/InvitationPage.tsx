import { useParams } from 'react-router'
import { SignedInBar } from '@/features/auth'
import { InvitationView } from '@/features/workspace'

/** `/invitations/:invitationId`: the page behind the link of an invitation email. */
export function InvitationPage() {
  const { invitationId = '' } = useParams()
  return (
    <div className="flex min-h-svh flex-col bg-muted">
      <SignedInBar />
      <main className="flex flex-1 items-start justify-center px-4 py-14">
        <div className="w-full max-w-[400px] rounded-md border bg-card p-6 shadow-raised">
          <InvitationView invitationId={invitationId} />
        </div>
      </main>
    </div>
  )
}
