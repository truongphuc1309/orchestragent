import { UserRoundCheck, UserRoundX } from 'lucide-react'
import type { Member } from '@/features/workspace'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/shared/ui/dropdown-menu'
import { UNASSIGNED } from '../filters'
import type { Person } from '../schemas'
import { FieldMenu, type FieldLook } from './FieldMenu'
import { PersonLabel } from './PersonLabel'

const NOBODY = (
  <span className="flex items-center gap-2 text-muted-foreground">
    <UserRoundX aria-hidden="true" className="size-4 shrink-0" /> Unassigned
  </span>
)

/**
 * Who an issue is assigned to: a member or nobody. Somebody who left the workspace is still named, but can no longer be
 * chosen. Agents join the list with PLAN Step 7.
 */
export function AssigneeField({
  name = 'Assignee',
  assignee,
  members,
  meId,
  look,
  readOnly,
  busy,
  onChange,
}: {
  name?: string
  assignee: Pick<Person, 'id' | 'name' | 'avatarUrl'> | null
  members: readonly Member[]
  meId: string
  look: FieldLook
  readOnly?: boolean
  busy?: boolean
  onChange: (assigneeId: string | null) => void
}) {
  return (
    <FieldMenu
      name={name}
      value={assignee?.id ?? UNASSIGNED}
      text={assignee?.name ?? 'Unassigned'}
      options={[
        { value: UNASSIGNED, text: 'Unassigned', content: NOBODY },
        ...members.map((member) => ({
          value: member.userId,
          text: member.displayName,
          content: <PersonLabel person={{ name: member.displayName, avatarUrl: member.avatarUrl }} />,
        })),
      ]}
      first={
        assignee?.id !== meId && (
          <>
            <DropdownMenuItem onSelect={() => onChange(meId)}>
              <UserRoundCheck aria-hidden="true" /> Assign to me
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )
      }
      look={look}
      readOnly={readOnly}
      busy={busy}
      onChange={(value) => onChange(value === UNASSIGNED ? null : value)}
    >
      {assignee === null ? <span className="text-muted-foreground">Unassigned</span> : <PersonLabel person={assignee} />}
    </FieldMenu>
  )
}
