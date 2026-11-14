import { useId } from 'react'
import { cn } from '@/shared/lib/utils'
import { STATUS_PALETTE } from '../palette'
import { STATUS_COLORS, type StatusColor } from '../schemas'

/** Radio buttons drawn as colour swatches: one colour of the palette is chosen. */
export function ColorPicker({
  value,
  onChange,
  label,
}: {
  value: StatusColor
  onChange: (color: StatusColor) => void
  label: string
}) {
  const name = useId()
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend className="p-0 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {STATUS_COLORS.map((color) => (
          <label key={color} className="relative cursor-pointer" title={STATUS_PALETTE[color].label}>
            <input
              type="radio"
              name={name}
              value={color}
              checked={value === color}
              onChange={() => onChange(color)}
              aria-label={STATUS_PALETTE[color].label}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className={cn(
                'block size-6 rounded-full border-2 border-transparent ring-offset-2 ring-offset-background',
                STATUS_PALETTE[color].dot,
                'peer-checked:ring-2 peer-checked:ring-ring peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
              )}
            />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
