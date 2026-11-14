import { AgentAvatar } from '@/shared/components/AgentAvatar'
import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'
import type { Agent } from '../schemas'
import { RuntimeStatusLozenge } from './RuntimeStatusLozenge'

interface Props {
  agent: Agent
  /** Whether the signed-in person may edit, archive and restore this agent. */
  canManage: boolean
  onEdit: () => void
  onArchive: () => void
  onRestore: () => void
  /** Shows the skills of an agent the person may not edit (those who may edit them do it in the edit dialog). */
  onShowSkills: () => void
}

/** One agent in the list: who it is, where it runs, and (for those who may) what can be done with it. */
export function AgentCard({ agent, canManage, onEdit, onArchive, onRestore, onShowSkills }: Props) {
  const preview = agent.instructions.replace(/\s+/g, ' ').trim()
  return (
    <li className={cn('flex gap-3 rounded-md border bg-card p-3 shadow-raised', agent.archived && 'bg-muted')}>
      <AgentAvatar avatarUrl={agent.avatarUrl} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={cn('text-base font-semibold', agent.archived && 'text-muted-foreground')}>{agent.name}</h2>
          {agent.archived && <Badge variant="neutral">Archived</Badge>}
          {agent.runtime && (
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              on {agent.runtime.deviceName} · {agent.runtime.provider}
              <RuntimeStatusLozenge status={agent.runtime.status} />
            </span>
          )}
        </div>
        <p className="m-0 line-clamp-2 text-sm text-muted-foreground">{preview === '' ? 'No instructions.' : preview}</p>
        <p className="m-0 text-xs text-muted-foreground">
          Created by {agent.createdByName}
          {agent.model !== null && ` · model ${agent.model}`}
          {agent.skillCount > 0 && ` · ${agent.skillCount} ${agent.skillCount === 1 ? 'skill' : 'skills'}`}
        </p>
      </div>
      {!canManage && agent.skillCount > 0 && (
        <div className="flex shrink-0 items-start gap-2">
          <Button variant="secondary" onClick={onShowSkills} aria-label={`Skills of ${agent.name}`}>
            Skills
          </Button>
        </div>
      )}
      {canManage && (
        <div className="flex shrink-0 items-start gap-2">
          {agent.archived ? (
            <Button variant="secondary" onClick={onRestore} aria-label={`Restore ${agent.name}`}>
              Restore
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={onEdit} aria-label={`Edit ${agent.name}`}>
                Edit
              </Button>
              <Button variant="ghost" onClick={onArchive} aria-label={`Archive ${agent.name}`}>
                Archive
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  )
}
