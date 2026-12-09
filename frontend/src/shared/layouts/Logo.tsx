import { cn } from '@/shared/lib/utils'

/**
 * The product mark ("Triad"): three round-capped arcs turning around one centre. Two arcs are people, the violet one
 * is the agent. Colours are the `--logo-*` tokens, so the mark follows the dark theme. The same drawing lives in
 * `public/favicon.svg`; keep them in step.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      className={cn('size-8 shrink-0', className)}
      fill="none"
      strokeWidth="8"
      strokeLinecap="round"
      strokeDasharray="32 106.23"
    >
      <circle cx="32" cy="32" r="22" className="stroke-logo-3" transform="rotate(-87 32 32)" />
      <circle cx="32" cy="32" r="22" className="stroke-logo-1" transform="rotate(33 32 32)" />
      <circle cx="32" cy="32" r="22" className="stroke-logo-2" transform="rotate(153 32 32)" />
    </svg>
  )
}

/** Mark plus wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span className="text-base font-semibold text-foreground">Orchestragent</span>
    </span>
  )
}
