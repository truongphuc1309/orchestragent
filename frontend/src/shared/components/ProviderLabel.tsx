import { Pi, Sparkles, SquareTerminal, Terminal, type LucideIcon } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

/**
 * Icons a provider may ask for. The frontend knows no agent CLI by name: the daemon reports each provider's display
 * name and icon key, and an unknown key falls back to a generic terminal.
 */
const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  terminal: Terminal,
  pi: Pi,
}

/** Muted 12 px provider name with its icon ("Claude Code", "Codex", "Pi"). */
export function ProviderLabel({ name, icon, className }: { name: string; icon?: string | null; className?: string }) {
  const Icon = (icon ? ICONS[icon] : undefined) ?? SquareTerminal
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs whitespace-nowrap text-muted-foreground', className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {name}
    </span>
  )
}
