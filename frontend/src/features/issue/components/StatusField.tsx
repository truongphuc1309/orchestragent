import { StatusLozenge, type Status } from '@/features/status'
import { FieldMenu, type FieldLook } from './FieldMenu'

/** The status of an issue; every status of the workspace can follow any other. */
export function StatusField({
  name = 'Status',
  status,
  statuses,
  look,
  readOnly,
  busy,
  onChange,
}: {
  name?: string
  status: Pick<Status, 'id' | 'name' | 'color'>
  statuses: readonly Status[]
  look: FieldLook
  readOnly?: boolean
  busy?: boolean
  onChange: (statusId: string) => void
}) {
  return (
    <FieldMenu
      name={name}
      value={status.id}
      text={status.name}
      options={statuses.map((one) => ({ value: one.id, text: one.name, content: <StatusLozenge status={one} /> }))}
      look={look}
      readOnly={readOnly}
      busy={busy}
      onChange={onChange}
    >
      <StatusLozenge status={status} />
    </FieldMenu>
  )
}
