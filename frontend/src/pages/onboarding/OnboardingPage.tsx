import { SignedInBar } from '@/features/auth'
import { Onboarding } from '@/features/workspace'

/** `/onboarding`: a signed-in person without a workspace joins one or creates one. */
export function OnboardingPage() {
  return (
    <div className="flex min-h-svh flex-col bg-muted">
      <SignedInBar />
      <main className="flex flex-1 items-start justify-center px-4 py-14">
        <div className="w-full max-w-[480px] rounded-md border bg-card p-6 shadow-raised">
          <Onboarding />
        </div>
      </main>
    </div>
  )
}
