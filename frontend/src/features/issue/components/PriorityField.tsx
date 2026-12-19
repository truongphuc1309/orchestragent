import { PriorityIcon } from '@/shared/components/PriorityIcon'
import { PRIORITIES, priorityLabel, type Priority } from '@constants/priority'
import { FieldMenu, type FieldLook } from './FieldMenu'

const OPTIONS = PRIORITIES.map((priority) => ({
  value: priority,
  text: priorityLabel(priority),
  content: <PriorityIcon priority={priority} showLabel />,
}))

/** The priority of an issue, Urgent to None. */
export function PriorityField({
  name = 'Priority',
  priority,
  look,
  readOnly,
  busy,
  onChange,
}: {
  name?: string
  priority: Priority
  look: FieldLook
  readOnly?: boolean
  busy?: boolean
  onChange: (priority: Priority) => void
}) {
  return (
    <FieldMenu
      name={name}
      value={priority}
      text={priorityLabel(priority)}
      options={OPTIONS}
      look={look}
      readOnly={readOnly}
      busy={busy}
      onChange={(value) => {
        const chosen = PRIORITIES.find((one) => one === value)
        if (chosen !== undefined) onChange(chosen)
      }}
    >
      <PriorityIcon priority={priority} showLabel />
    </FieldMenu>
  )
}
