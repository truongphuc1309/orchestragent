import { StatusDot } from '@/shared/components/StatusDot'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { COLORS } from '../palette'
import { statusColorSchema, type StatusColor } from '../schemas'

/**
 * The nine colours as round swatches. A radio group: the arrow keys move, each colour has a name, and the chosen one is
 * written out, so that the colour is not the only sign.
 */
export function ColorPicker({ value, onChange }: { value: StatusColor; onChange: (color: StatusColor) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span id="status-color-label" className="text-xs font-semibold">
        Colour: <span className="font-normal">{COLORS.find(({ color }) => color === value)?.label}</span>
      </span>
      <RadioGroup
        aria-labelledby="status-color-label"
        value={value}
        onValueChange={(next) => onChange(statusColorSchema.parse(next))}
        className="flex flex-wrap gap-3"
      >
        {COLORS.map(({ color, label, tone }) => (
          <label key={color} title={label} className="relative flex cursor-pointer">
            <RadioGroupItem value={color} aria-label={label} className="absolute inset-0 size-6 opacity-0" />
            <StatusDot
              tone={tone}
              className="size-6 ring-offset-2 ring-offset-popover peer-focus-visible:outline-2 peer-focus-visible:outline-offset-5 peer-focus-visible:outline-ring peer-data-[state=checked]:ring-2 peer-data-[state=checked]:ring-primary"
            />
          </label>
        ))}
      </RadioGroup>
    </div>
  )
}
