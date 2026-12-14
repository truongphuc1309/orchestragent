import type * as React from 'react'
import { CommandLine } from '@/shared/components/CommandLine'

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h3 className="font-semibold">{title}</h3>
        {children}
      </div>
    </li>
  )
}

/**
 * How to connect a computer (UI-SPEC 6.11, spec "Computers page guide"): install, `orchestragent login` approved in
 * the browser, then start. Credentials are never created or shown in the web app.
 */
export function ConnectComputerGuide() {
  return (
    <section
      aria-labelledby="connect-computer-title"
      className="flex max-w-[760px] flex-col gap-4 rounded-md border bg-card p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="connect-computer-title" className="text-base font-semibold">
          Connect a computer
        </h2>
        <p className="text-muted-foreground">Three steps on the computer that will run your agents.</p>
      </div>
      <ol className="flex flex-col gap-4">
        <Step number={1} title="Install the program">
          <p className="text-muted-foreground">Install the orchestragent program on the computer.</p>
        </Step>
        <Step number={2} title="Sign in">
          <p className="text-muted-foreground">
            Run this and approve the computer in the browser page that opens. On a server without a browser, open the
            printed link on any device.
          </p>
          <CommandLine command="orchestragent login" />
        </Step>
        <Step number={3} title="Check and start">
          <CommandLine command="orchestragent doctor" />
          <CommandLine command="orchestragent start" />
        </Step>
      </ol>
    </section>
  )
}
