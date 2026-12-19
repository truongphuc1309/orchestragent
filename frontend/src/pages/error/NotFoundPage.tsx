import { Link } from 'react-router'
import { Button } from '@/shared/ui/button'
import { LogoMark } from '@/shared/layouts/Logo'

export function NotFoundPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <LogoMark className="size-12" />
      <h1 className="text-2xl leading-7 font-semibold">Page not found</h1>
      <p className="text-muted-foreground">The address may be wrong, or the page was moved.</p>
      <Button variant="primary" asChild>
        <Link to="/">Go to the start page</Link>
      </Button>
    </main>
  )
}
