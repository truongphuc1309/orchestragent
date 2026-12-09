import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

/** A key name ("Ctrl", "Enter") in keyboard hints. */
export function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      className={cn(
        'inline-block rounded-sm border border-border bg-muted px-1 font-sans text-2xs leading-[14px] text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}
