import { cn } from '@/shared/lib/utils'
import type { Tone } from '@constants/tones'

const DOT: Record<Tone, string> = {
  neutral: 'bg-input',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  discovery: 'bg-agent',
  orange: 'bg-orange',
  teal: 'bg-teal',
  pink: 'bg-pink',
}

/** 8 px dot in a status colour, next to a status name in lists and menus. Decorative: the name says the status. */
export function StatusDot({ tone = 'neutral', className }: { tone?: Tone; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-tone={tone}
      className={cn('inline-block size-2 shrink-0 rounded-full', DOT[tone], className)}
    />
  )
}
