import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'

export type FieldOption = {
  value: string
  /** The value in words, for the keyboard (typing jumps to it) and screen readers. */
  text: string
  content: ReactNode
}

/** `row`: only the value and a small arrow, for a list. `field`: a full-width field, for the panel and the dialog. */
export type FieldLook = 'row' | 'field'

/**
 * One value of an issue that is chosen from a menu: status, priority, assignee, project. Shared by list, issue page and
 * dialog. Its name says what it is and what it holds ("Status of WEB-12: To do"). Read only, it is just the value.
 */
export function FieldMenu({
  name,
  value,
  text,
  options,
  look,
  readOnly = false,
  invalid = false,
  busy = false,
  first,
  onChange,
  children,
}: {
  name: string
  /** The chosen option's value; one that is not among the options marks none of them. */
  value: string
  /** The chosen value in words. */
  text: string
  options: readonly FieldOption[]
  look: FieldLook
  readOnly?: boolean
  invalid?: boolean
  /** A change is being saved. The button stays usable: disabling it would drop the keyboard focus. */
  busy?: boolean
  /** Shown above the options ("Assign to me"). */
  first?: ReactNode
  onChange: (value: string) => void
  /** The chosen value as it is shown. */
  children: ReactNode
}) {
  if (readOnly) return <span className="inline-flex min-w-0 max-w-full items-center gap-2">{children}</span>
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="subtle"
          size={look === 'row' ? 'sm' : 'default'}
          aria-label={`${name}: ${text}`}
          aria-busy={busy || undefined}
          aria-invalid={invalid || undefined}
          className={cn(
            'max-w-full min-w-0 justify-start gap-1 font-normal aria-busy:opacity-55',
            look === 'row' ? '-ml-1 px-1 text-sm' : 'w-full border border-input bg-background px-2 aria-invalid:border-destructive',
          )}
        >
          <span className={cn('flex min-w-0 items-center gap-2', look === 'field' && 'flex-1')}>{children}</span>
          <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-w-80">
        {first}
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => {
            if (next !== value) onChange(next)
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} textValue={option.text}>
              {option.content}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
