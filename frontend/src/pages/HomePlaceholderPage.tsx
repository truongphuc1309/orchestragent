import { Link } from 'react-router'
import { AccountMenu } from '@/features/auth'
import { Logo } from '@/shared/layouts/Logo'

/** Stands in for the app until workspaces exist (PLAN.md step 3). Only signed-in people reach it. */
export function HomePlaceholderPage() {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center gap-3 p-6">
      <div className="absolute top-2 right-4">
        <AccountMenu />
      </div>
      <Logo />
      <p className="text-muted-foreground">The app is being rebuilt.</p>
      <Link className="font-medium text-primary hover:underline" to="/computers">
        Your computers
      </Link>
      {import.meta.env.DEV && (
        <Link className="font-medium text-primary hover:underline" to="/dev/components">
          Open the component gallery
        </Link>
      )}
    </main>
  )
}
