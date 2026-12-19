import { SearchX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { SignedInBar } from '@/features/auth'
import { Button } from '@/shared/ui/button'

/**
 * A workspace address the person cannot open: it does not exist, or they are not a member (the two look the same on
 * purpose, so outsiders cannot tell a workspace exists).
 */
export function WorkspaceNotFoundPage() {
  const { key = '' } = useParams()
  return (
    <div className="flex min-h-svh flex-col bg-muted">
      <SignedInBar />
      <main className="flex flex-1 items-start justify-center px-4 py-14">
        <section
          aria-labelledby="not-found-title"
          className="flex w-full max-w-[480px] flex-col items-center gap-3 rounded-md border bg-card p-6 text-center shadow-raised"
        >
          <SearchX aria-hidden="true" className="size-10 text-muted-foreground" />
          <h1 id="not-found-title" className="text-xl leading-6 font-semibold">
            Workspace not found
          </h1>
          <p className="text-muted-foreground">
            There is no workspace at <span className="font-mono text-foreground">/w/{key.toLowerCase()}</span>, or you
            are not a member of it.
          </p>
          <Button variant="primary" asChild>
            <Link to="/">Go to my workspace</Link>
          </Button>
          <p className="text-xs text-muted-foreground">Expecting an invitation? It is sent to the email you sign in with.</p>
        </section>
      </main>
    </div>
  )
}
