import { Monitor, MoreHorizontal, Unplug } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '@/shared/api/errors'
import { EmptyState } from '@/shared/components/EmptyState'
import { Notice } from '@/shared/components/Notice'
import { formatDate, formatDateTime, formatRelative } from '@/shared/lib/time'
import { Button } from '@/shared/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { Skeleton } from '@/shared/ui/skeleton'
import { useMachines } from '../hooks'
import type { Machine } from '../schemas'
import { DisconnectComputerDialog } from './DisconnectComputerDialog'

const HEAD = 'h-8 px-3 text-left text-xs font-semibold whitespace-nowrap text-muted-foreground'
const CELL = 'h-10 px-3 whitespace-nowrap'

/** The signed-in person's connected computers, each with a Disconnect action (UI-SPEC 6.11). */
export function ConnectedComputers() {
  const machines = useMachines()
  const [disconnecting, setDisconnecting] = useState<Machine | null>(null)

  if (machines.isPending) {
    return (
      <div role="status" aria-label="Loading your computers" className="flex flex-col gap-2">
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
      </div>
    )
  }

  if (machines.isError) {
    return (
      <Notice
        tone="danger"
        action={
          <Button size="sm" onClick={() => void machines.refetch()}>
            Try again
          </Button>
        }
      >
        {machines.error instanceof ApiError && machines.error.retryable
          ? 'Orchestragent is temporarily unavailable. Try again in a moment.'
          : 'Could not load your computers.'}
      </Notice>
    )
  }

  if (machines.data.length === 0) {
    return (
      <EmptyState
        icon={Monitor}
        title="No computer is connected yet"
        description="Follow the steps below to connect one."
        className="rounded-md border bg-card"
      />
    )
  }

  return (
    <>
      <div className="relative overflow-x-auto rounded-md border bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">Your connected computers</caption>
          <thead className="border-b">
            <tr>
              <th scope="col" className={HEAD}>
                Computer
              </th>
              <th scope="col" className={HEAD}>
                System
              </th>
              <th scope="col" className={HEAD}>
                CLI version
              </th>
              <th scope="col" className={HEAD}>
                Connected
              </th>
              <th scope="col" className={HEAD}>
                Last used
              </th>
              <th scope="col" className={HEAD}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {machines.data.map((machine) => (
              <tr key={machine.id} className="border-b last:border-b-0">
                <th scope="row" className={`${CELL} text-left font-semibold`}>
                  {machine.hostname}
                </th>
                <td className={CELL}>{machine.os}</td>
                <td className={`${CELL} font-mono text-xs text-muted-foreground`}>{machine.cliVersion}</td>
                <td className={CELL} title={formatDateTime(machine.connectedAt)}>
                  {formatDate(machine.connectedAt)}
                </td>
                <td className={CELL} title={formatDateTime(machine.lastSeenAt)}>
                  {formatRelative(machine.lastSeenAt)}
                </td>
                <td className={`${CELL} w-10 text-right`}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="subtle" size="icon-sm" aria-label={`Actions for ${machine.hostname}`}>
                        <MoreHorizontal aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem variant="destructive" onSelect={() => setDisconnecting(machine)}>
                        <Unplug aria-hidden="true" />
                        Disconnect
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DisconnectComputerDialog machine={disconnecting} onClose={() => setDisconnecting(null)} />
    </>
  )
}
