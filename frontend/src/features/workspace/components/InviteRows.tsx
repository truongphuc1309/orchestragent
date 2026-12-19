import { Plus, Send, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Notice } from '@/shared/components/Notice'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { useInvite } from '../hooks'
import { emailError, failureMessage } from '../messages'
import type { Role, Workspace } from '../schemas'

type Row = { id: number; email: string; role: Role }

let nextRow = 0
const emptyRow = (): Row => ({ id: nextRow++, email: '', role: 'member' })

function sendLabel(count: number): string {
  return count > 1 ? `Send ${count} invitations` : 'Send invitation'
}

/** Onboarding step 2: several addresses, each with a role, sent together; or skipped. */
export function InviteRows({ workspace, onDone }: { workspace: Workspace; onDone: (sent: number) => void }) {
  const invite = useInvite(workspace.id)
  const [rows, setRows] = useState<Row[]>(() => [emptyRow(), emptyRow()])
  const [tried, setTried] = useState(false)
  const filled = rows.filter((row) => row.email.trim() !== '')

  function change(id: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  function remove(id: number) {
    setRows((current) => (current.length > 1 ? current.filter((row) => row.id !== id) : [emptyRow()]))
  }

  function send(event: FormEvent) {
    event.preventDefault()
    setTried(true)
    if (filled.length === 0 || filled.some((row) => emailError(row.email) !== null)) return
    invite.mutate(
      filled.map((row) => ({ email: row.email.trim(), role: row.role })),
      { onSuccess: (sent) => onDone(sent.length) },
    )
  }

  return (
    <form noValidate onSubmit={send} className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3" aria-label="People to invite">
        {rows.map((row, index) => {
          const message = tried && row.email.trim() !== '' ? emailError(row.email) : null
          return (
            <li key={row.id} className="flex items-start gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Label htmlFor={`invite-email-${row.id}`}>Email</Label>
                <Input
                  id={`invite-email-${row.id}`}
                  type="email"
                  value={row.email}
                  placeholder="teammate@company.com"
                  aria-label={`Email ${index + 1}`}
                  aria-invalid={message !== null}
                  onChange={(event) => change(row.id, { email: event.target.value })}
                />
                {message !== null && <p className="text-xs text-danger">{message}</p>}
              </div>
              <div className="flex w-32 flex-col gap-1">
                <Label>Role</Label>
                <Select value={row.role} onValueChange={(role) => change(row.id, { role: role === 'admin' ? 'admin' : 'member' })}>
                  <SelectTrigger aria-label={`Role ${index + 1}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                variant="subtle"
                size="icon"
                aria-label="Remove this person"
                className="mt-5"
                onClick={() => remove(row.id)}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          )
        })}
      </ul>
      <div>
        <Button type="button" variant="subtle" onClick={() => setRows((current) => [...current, emptyRow()])}>
          <Plus aria-hidden="true" />
          Add another
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        We email each person a link. They join by signing in with the Google account of that address. Invitations
        expire after 7 days.
      </p>
      {invite.error !== null && (
        <Notice tone="danger">{failureMessage(invite.error, 'Could not send the invitations. Try again.')}</Notice>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={filled.length === 0} loading={invite.isPending}>
          <Send aria-hidden="true" />
          {sendLabel(filled.length)}
        </Button>
        <Button type="button" variant="subtle" disabled={invite.isPending} onClick={() => onDone(0)}>
          Skip for now
        </Button>
      </div>
    </form>
  )
}
