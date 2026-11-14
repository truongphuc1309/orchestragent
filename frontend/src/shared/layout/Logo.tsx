import { cn } from '@/shared/lib/utils'

/**
 * The product mark: three arcs turning around one centre, like the sections of an orchestra. The two blue arcs are
 * people, the violet arc is the agent. Colours are tokens (`--logo-*`), so the mark follows the dark theme. The same
 * drawing lives in `public/favicon.svg` and `docs/brand/`; keep them in step.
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
      <circle cx="32" cy="32" r="22" className="stroke-logo-violet" transform="rotate(-87 32 32)" />
      <circle cx="32" cy="32" r="22" className="stroke-logo-blue" transform="rotate(33 32 32)" />
      <circle cx="32" cy="32" r="22" className="stroke-logo-sky" transform="rotate(153 32 32)" />
    </svg>
  )
}

/** Mark plus wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark />
      <span className="text-base font-semibold tracking-tight text-foreground">Orchestragent</span>
    </span>
  )
}
