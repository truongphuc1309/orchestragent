import { RadioGroup as RadioGroupPrimitive } from 'radix-ui'
import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

function RadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return <RadioGroupPrimitive.Root data-slot="radio-group" className={cn('grid gap-2', className)} {...props} />
}

/** Round radio: a 2 px input border, a thick primary ring when checked. */
function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        'peer size-4 shrink-0 rounded-full border-2 border-input bg-background outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-[5px] data-[state=checked]:border-primary',
        className,
      )}
      {...props}
    />
  )
}

/**
 * A radio as a selectable card (title, description), as in the agent form's permission level. The whole card is the
 * label of the radio, so a click anywhere selects it.
 */
function RadioCard({
  value,
  title,
  description,
  disabled,
  className,
  children,
}: {
  value: string
  title: React.ReactNode
  description?: React.ReactNode
  disabled?: boolean
  className?: string
  children?: React.ReactNode
}) {
  return (
    <label
      data-slot="radio-card"
      className={cn(
        'flex flex-1 cursor-pointer items-start gap-3 rounded-md border border-input bg-background p-3 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-selected has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary has-disabled:cursor-not-allowed has-disabled:border-dashed has-disabled:border-border has-disabled:bg-muted',
        className,
      )}
    >
      <RadioGroupItem value={value} disabled={disabled} className="mt-0.5" />
      <span className="flex min-w-0 flex-col gap-0.5 peer-disabled:opacity-60">
        <span className="font-semibold">{title}</span>
        {description && <span className="text-xs text-muted-foreground">{description}</span>}
        {children}
      </span>
    </label>
  )
}

export { RadioCard, RadioGroup, RadioGroupItem }
