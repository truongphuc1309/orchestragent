import { Link } from 'react-router'
import { Logo } from '@/shared/layouts/Logo'

/** Stands in for the app until sign-in and workspaces exist (PLAN.md steps 1 and 3). */
export function HomePlaceholderPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 p-6">
      <Logo />
      <p className="text-muted-foreground">The app is being rebuilt.</p>
      {import.meta.env.DEV && (
        <Link className="font-medium text-primary hover:underline" to="/dev/components">
          Open the component gallery
        </Link>
      )}
    </main>
  )
}
