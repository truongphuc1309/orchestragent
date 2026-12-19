import { ArrowLeft, CircleCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Notice } from '@/shared/components/Notice'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { useMyInvitations } from '../hooks'
import { workspacePath } from '../key'
import type { Workspace } from '../schemas'
import { CreateWorkspaceForm } from './CreateWorkspaceForm'
import { InvitationPicker } from './InvitationPicker'
import { InviteRows } from './InviteRows'

type Done = { kind: 'joined'; workspaces: Workspace[] } | { kind: 'created'; workspace: Workspace; sent: number }

function list(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`
}

function Steps({ step }: { step: 1 | 2 }) {
  const dot = (n: 1 | 2) =>
    cn(
      'flex size-5 items-center justify-center rounded-full text-2xs font-bold',
      step >= n ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
    )
  return (
    <ol aria-label="Steps" className="flex items-center gap-3 text-xs text-muted-foreground">
      <li aria-current={step === 1 ? 'step' : undefined} className={cn('flex items-center gap-1.5', step === 1 && 'font-semibold text-foreground')}>
        <span className={dot(1)}>1</span>Workspace
      </li>
      <li aria-hidden="true" className="h-px w-6 bg-border" />
      <li aria-current={step === 2 ? 'step' : undefined} className={cn('flex items-center gap-1.5', step === 2 && 'font-semibold text-foreground')}>
        <span className={dot(2)}>2</span>Invite people
      </li>
    </ol>
  )
}

/**
 * The page of a signed-in person without a workspace (canvas page 10): join the workspaces they were invited to, or
 * create one and invite people to it.
 */
export function Onboarding() {
  const invitations = useMyInvitations()
  const [view, setView] = useState<'pick' | 'create' | 'invite'>('pick')
  const [created, setCreated] = useState<Workspace | null>(null)
  const [done, setDone] = useState<Done | null>(null)

  if (done !== null) {
    const first = done.kind === 'joined' ? done.workspaces[0] : done.workspace
    const names = done.kind === 'joined' ? done.workspaces.map((w) => w.name) : []
    const title =
      done.kind === 'joined'
        ? names.length > 1
          ? `You joined ${names.length} workspaces`
          : `You joined ${names[0] ?? ''}`
        : `Workspace ${done.workspace.name} is ready`
    const text =
      done.kind === 'joined'
        ? `${list(names)}. You can see their projects and issues now.`
        : `${done.sent > 0 ? `${done.sent} invitation${done.sent > 1 ? 's' : ''} sent. ` : ''}Its address is ${window.location.host}${workspacePath(done.workspace.key)}. You are the owner.`
    return (
      <section className="flex flex-col items-center gap-3 text-center" aria-labelledby="onboarding-title">
        <CircleCheck aria-hidden="true" className="size-10 text-success" />
        <h1 id="onboarding-title" className="text-xl leading-6 font-semibold">
          {title}
        </h1>
        <p className="text-muted-foreground">{text}</p>
        {first !== undefined && (
          <Button variant="primary" asChild>
            <Link to={`${workspacePath(first.key)}/issues`}>Go to workspace</Link>
          </Button>
        )}
      </section>
    )
  }

  if (invitations.isPending) {
    return (
      <div role="status" aria-label="Loading your invitations" className="flex flex-col gap-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    )
  }

  const invited = (invitations.data ?? []).length > 0
  const picking = invited && view === 'pick'
  const title = view === 'invite' ? 'Invite your team' : picking ? 'You have been invited' : 'Create your workspace'
  const lead =
    view === 'invite'
      ? `Invite people to ${created?.name ?? ''} now, or later from Settings, Members.`
      : picking
        ? 'Join one or more workspaces you were invited to, and create your own if you like.'
        : 'A workspace is where your team, projects, issues and agents live. You are not in any workspace yet.'

  return (
    <section className="flex flex-col gap-5" aria-labelledby="onboarding-title">
      {!picking && <Steps step={view === 'invite' ? 2 : 1} />}
      <div className="flex flex-col gap-1">
        <h1 id="onboarding-title" className="text-xl leading-6 font-semibold">
          {title}
        </h1>
        <p className="text-muted-foreground">{lead}</p>
      </div>
      {invitations.isError && (
        <Notice
          tone="warning"
          action={
            <Button size="sm" onClick={() => void invitations.refetch()}>
              Try again
            </Button>
          }
        >
          Could not load your invitations.
        </Notice>
      )}
      {picking && invitations.data !== undefined ? (
        <InvitationPicker
          invitations={invitations.data}
          onJoined={(workspaces) => setDone({ kind: 'joined', workspaces })}
          onCreate={() => setView('create')}
        />
      ) : view === 'invite' && created !== null ? (
        <InviteRows workspace={created} onDone={(sent) => setDone({ kind: 'created', workspace: created, sent })} />
      ) : (
        <CreateWorkspaceForm
          onCreated={(workspace) => {
            setCreated(workspace)
            setView('invite')
          }}
          extra={
            invited ? (
              <Button type="button" variant="subtle" onClick={() => setView('pick')}>
                <ArrowLeft aria-hidden="true" />
                Back to invitations
              </Button>
            ) : undefined
          }
        />
      )}
    </section>
  )
}
