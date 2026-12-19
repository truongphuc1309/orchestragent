import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/shared/lib/utils'

/** Shared look of text fields and select triggers: 1 px input border, 2 px ring on focus, red ring when invalid. */
const fieldVariants = cva(
  'flex w-full min-w-0 items-center gap-1.5 rounded-sm border border-input bg-background text-left text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive disabled:cursor-not-allowed disabled:border-border disabled:bg-secondary disabled:text-muted-foreground',
  {
    variants: {
      fieldSize: {
        default: 'h-8 px-2 text-sm',
        sm: 'h-6 px-1.5 text-xs',
        lg: 'h-10 px-2 text-sm',
      },
    },
    defaultVariants: { fieldSize: 'default' },
  },
)

type InputProps = React.ComponentProps<'input'> & VariantProps<typeof fieldVariants>

function Input({ className, type = 'text', fieldSize, ...props }: InputProps) {
  return <input type={type} data-slot="input" className={cn(fieldVariants({ fieldSize }), className)} {...props} />
}

export { Input, fieldVariants }
export type { InputProps }
