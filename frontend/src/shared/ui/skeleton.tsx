import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-skeleton rounded-sm bg-secondary motion-reduce:animate-none', className)}
      {...props}
    />
  )
}

export { Skeleton }
