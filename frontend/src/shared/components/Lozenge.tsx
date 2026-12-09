import { cva } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/shared/lib/utils'
import type { Tone } from '@constants/tones'


const lozengeVariants = cva(
  "inline-flex h-4 items-center gap-1 rounded-sm px-1 align-middle text-2xs font-bold tracking-[0.2px] whitespace-nowrap uppercase [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: 'bg-neutral-subtle text-neutral',
        info: 'bg-info-subtle text-info',
        success: 'bg-success-subtle text-success',
        warning: 'bg-warning-subtle text-warning',
        danger: 'bg-danger-subtle text-danger',
        discovery: 'bg-discovery-subtle text-discovery',
        orange: 'bg-orange-subtle text-orange',
        teal: 'bg-teal-subtle text-teal',
        pink: 'bg-pink-subtle text-pink',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

/** Small uppercase label for statuses and states ("In progress", "Awaiting review", "Agent"). */
export function Lozenge({
  tone = 'neutral',
  className,
  ...props
}: React.ComponentProps<'span'> & { tone?: Tone }) {
  return <span data-slot="lozenge" data-tone={tone} className={cn(lozengeVariants({ tone }), className)} {...props} />
}
