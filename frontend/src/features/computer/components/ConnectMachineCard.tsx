import { MonitorOff } from 'lucide-react'
import { Link } from 'react-router'

/** The sidebar's note while no machine of the workspace is online, leading to the Machines page and its guide. */
export function ConnectMachineCard({ to }: { to: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border bg-card p-3 text-xs">
      <span className="flex items-center gap-1.5 font-semibold text-foreground">
        <MonitorOff aria-hidden="true" className="size-3.5 text-muted-foreground" />
        No machine online
      </span>
      <span className="text-muted-foreground">Agents need a machine to run on. Connect yours in three steps.</span>
      <Link to={to} className="font-semibold text-primary hover:underline">
        Connect a machine
      </Link>
    </div>
  )
}
