import { Label as LabelPrimitive } from 'radix-ui'
import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

/** Field label: 12 px semibold, muted. */
function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'text-xs font-semibold text-muted-foreground select-none peer-disabled:cursor-not-allowed group-data-[disabled=true]:opacity-60',
        className,
      )}
      {...props}
    />
  )
}

export { Label }
