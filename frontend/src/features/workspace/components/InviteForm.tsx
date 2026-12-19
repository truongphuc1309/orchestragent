import { Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { useInvite } from '../hooks'
import { emailError, inviteError } from '../messages'
import { canInvite } from '../permissions'
import type { Member, Role, Workspace } from '../schemas'

/** "Invite by email" of the members page: one address and a role the caller may give. */
export function InviteForm({ workspace, members }: { workspace: Workspace; members: Member[] }) {
  const invite = useInvite(workspace.id)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('member')
  const [message, setMessage] = useState<string | null>(null)
  const roles: Role[] = (['member', 'admin'] as const).filter((r) => canInvite(workspace.role, r))

  function send(event: FormEvent) {
    event.preventDefault()
    const address = email.trim()
    const wrong = emailError(address)
    setMessage(wrong)
    if (wrong !== null) return
    invite.mutate([{ email: address, role }], {
      onSuccess: () => {
        setEmail('')
        toast.success(`Invitation sent to ${address.toLowerCase()}`)
      },
      onError: (error) => {
        const member = members.find((m) => m.email.toLowerCase() === address.toLowerCase())
        setMessage(inviteError(error, { email: address.toLowerCase(), workspaceName: workspace.name, memberName: member?.displayName }))
      },
    })
  }

  return (
    <form noValidate onSubmit={send} className="flex flex-col gap-2 rounded-md border bg-card p-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <Label htmlFor="invite-email">Invite by email</Label>
          <Input
            id="invite-email"
            type="email"
            value={email}
            placeholder="teammate@company.com"
            aria-invalid={message !== null}
            aria-describedby={message !== null ? 'invite-email-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              setMessage(null)
            }}
          />
          {message !== null && (
            <p id="invite-email-error" className="text-xs text-danger">
              {message}
            </p>
          )}
        </div>
        <div className="flex w-40 flex-col gap-1">
          <Label htmlFor="invite-role">Role</Label>
          <Select value={role} onValueChange={(value) => setRole(value === 'admin' ? 'admin' : 'member')}>
            <SelectTrigger id="invite-role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((r) => (
                <SelectItem key={r} value={r}>
                  {r === 'admin' ? 'Admin' : 'Member'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" variant="primary" className="mt-5" loading={invite.isPending}>
          <Mail aria-hidden="true" />
          Send invite
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        We email a link. They join by signing in with the Google account of that address. Invitations expire after 7
        days.
      </p>
    </form>
  )
}
