import { Check, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import { Lozenge } from '@/shared/components/Lozenge'
import { Button } from '@/shared/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { useChangeRole } from '../hooks'
import { failureMessage } from '../messages'
import { canChangeRole, roleLabel } from '../permissions'
import type { Member, Role, Workspace } from '../schemas'
import { roleTone } from '../roleTone'

const ROLES: { role: Role; description: string }[] = [
  { role: 'owner', description: 'Manages everyone, including other owners.' },
  { role: 'admin', description: 'Manages members, statuses and projects; edits any agent.' },
  { role: 'member', description: 'Works on issues and comments; manages own agents.' },
]

/** The role of a member as a menu, for those allowed to change it; roles the caller may not give are disabled. */
export function RoleMenu({ workspace, member }: { workspace: Workspace; member: Member }) {
  const change = useChangeRole(workspace.id)

  function choose(role: Role) {
    if (role === member.role) return
    change.mutate(
      { userId: member.userId, role },
      {
        onSuccess: () => toast.success(`${member.displayName} is now ${role === 'admin' ? 'an' : 'a'} ${role}.`),
        onError: (error) => toast.error(failureMessage(error, 'Could not change the role. Try again.')),
      },
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="subtle" size="sm" aria-label={`Change role of ${member.displayName}`} disabled={change.isPending} className="gap-1 px-1">
          <Lozenge tone={roleTone(member.role)}>{roleLabel(member.role)}</Lozenge>
          <ChevronDown aria-hidden="true" className="size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        {ROLES.map(({ role, description }) => (
          <DropdownMenuItem
            key={role}
            disabled={role !== member.role && !canChangeRole(workspace.role, member.role, role)}
            aria-current={role === member.role ? 'true' : undefined}
            onSelect={() => choose(role)}
            className="items-start py-2"
          >
            <span className="flex size-4 shrink-0 pt-0.5">{role === member.role && <Check aria-hidden="true" />}</span>
            <span className="flex flex-col">
              <span className="font-semibold">{roleLabel(role)}</span>
              <span className="text-xs text-muted-foreground">{description}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
