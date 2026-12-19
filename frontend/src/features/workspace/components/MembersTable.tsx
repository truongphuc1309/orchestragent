import { useState } from 'react'
import { toast } from 'sonner'
import { Lozenge } from '@/shared/components/Lozenge'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { formatDate } from '@/shared/lib/time'
import { Button } from '@/shared/ui/button'
import { useRemoveMember } from '../hooks'
import { failureMessage } from '../messages'
import { canChangeRole, canRemove, roleLabel } from '../permissions'
import type { Member, Role, Workspace } from '../schemas'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { RoleMenu } from './RoleMenu'
import { roleTone } from '../roleTone'

const ROLES: Role[] = ['owner', 'admin', 'member']

/**
 * The members of a workspace with their roles. The role menu and Remove show only where the caller's role allows
 * them (`permissions.ts`); a person changes nothing on their own row (they leave with "Leave workspace").
 */
export function MembersTable({ workspace, members, meId }: { workspace: Workspace; members: Member[]; meId: string }) {
  const remove = useRemoveMember(workspace.id)
  const [removing, setRemoving] = useState<Member | null>(null)

  function confirmRemove() {
    if (removing === null) return
    const name = removing.displayName
    remove.mutate(removing.userId, {
      onSuccess: () => {
        setRemoving(null)
        toast.success(`${name} was removed from ${workspace.name}.`)
      },
      onError: (error) => toast.error(failureMessage(error, 'Could not remove this member. Try again.')),
    })
  }

  return (
    <>
      <div className="rounded-md border bg-card">
        <table className="w-full text-sm">
          <caption className="sr-only">Members of {workspace.name}</caption>
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="px-3 py-2 font-semibold">Name</th>
              <th scope="col" className="hidden px-3 py-2 font-semibold md:table-cell">Email</th>
              <th scope="col" className="px-3 py-2 font-semibold">Role</th>
              <th scope="col" className="hidden px-3 py-2 font-semibold md:table-cell">Joined</th>
              <th scope="col" className="px-3 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const me = member.userId === meId
              const menu = !me && ROLES.some((role) => role !== member.role && canChangeRole(workspace.role, member.role, role))
              return (
                <tr key={member.userId} className="border-b last:border-b-0">
                  <td className="px-3 py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <UserAvatar name={member.displayName} imageUrl={member.avatarUrl} size={24} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">
                          <span className="font-semibold">{member.displayName}</span>
                          {me && <span className="text-xs text-muted-foreground"> (you)</span>}
                        </span>
                        <span className="truncate text-xs text-muted-foreground md:hidden">{member.email}</span>
                      </span>
                    </span>
                  </td>
                  <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">{member.email}</td>
                  <td className="px-3 py-2">
                    {menu ? (
                      <RoleMenu workspace={workspace} member={member} />
                    ) : (
                      <Lozenge tone={roleTone(member.role)}>{roleLabel(member.role)}</Lozenge>
                    )}
                  </td>
                  <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">{formatDate(member.joinedAt)}</td>
                  <td className="px-3 py-2 text-right">
                    {!me && canRemove(workspace.role, member.role) && (
                      <Button variant="subtle" size="sm" onClick={() => setRemoving(member)}>
                        Remove{' '}
                        <span className="sr-only">{member.displayName}</span>
                      </Button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={`Remove ${removing?.displayName ?? ''} from ${workspace.name}?`}
        description={`${removing?.displayName.split(' ')[0] ?? ''} loses access to ${workspace.name} at once, and their machines stop taking runs for it. Their issues, comments and agents stay. Issues assigned to them stay assigned until someone changes them.`}
        confirmLabel="Remove member"
        pending={remove.isPending}
        onConfirm={confirmRemove}
        onClose={() => setRemoving(null)}
      />
    </>
  )
}
