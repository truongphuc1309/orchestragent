import { Shield, ShieldOff } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

/** Which sandbox a computer runs agents in. `null` means none: shown as a warning, never hidden. */
export function SandboxBadge({ driver, className }: { driver: string | null; className?: string }) {
  if (driver === null) {
    return (
      <span
        data-state="off"
        className={cn(
          'inline-flex items-center gap-1 rounded-sm bg-warning-subtle px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-warning',
          className,
        )}
      >
        <ShieldOff className="size-3.5 shrink-0" aria-hidden="true" />
        Sandbox: off
      </span>
    )
  }
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs whitespace-nowrap text-muted-foreground', className)}>
      <Shield className="size-3.5 shrink-0" aria-hidden="true" />
      Sandbox: {driver}
    </span>
  )
}
