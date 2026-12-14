import { Link } from 'react-router'
import { AccountMenu } from '@/features/auth'
import { ConnectComputerGuide, ConnectedComputers } from '@/features/computer'
import { Logo } from '@/shared/layouts/Logo'

/**
 * `/computers`: the signed-in person's connected computers and the guide to connect one. Temporary address until
 * workspaces exist: UI-SPEC 6.11 puts this page inside a workspace, next to the runtimes.
 */
export function ComputersPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between border-b px-4">
        <Link to="/" aria-label="Start page">
          <Logo />
        </Link>
        <AccountMenu />
      </header>
      <main className="flex w-full max-w-[1100px] flex-col gap-6 p-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl leading-7 font-semibold">Computers</h1>
          <p className="text-muted-foreground">
            A computer runs your agents. Install the program, run orchestragent login, and start it.
          </p>
        </div>
        <section aria-labelledby="my-computers-title" className="flex flex-col gap-2">
          <h2 id="my-computers-title" className="text-base font-semibold">
            Your connected computers
          </h2>
          <ConnectedComputers />
        </section>
        <ConnectComputerGuide />
      </main>
    </div>
  )
}
