import { cn } from '@/shared/lib/utils'
import type { Actor } from '@typings/actor'
import { ActorAvatar } from './ActorAvatar'
import { Lozenge } from './Lozenge'

/** Avatar, bold name and, for an agent, the purple "Agent" lozenge. */
export function ActorName({ actor, className }: { actor: Actor; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap', className)}>
      <ActorAvatar actor={actor} size={24} />
      <span className="font-semibold">{actor.name}</span>
      {actor.kind === 'agent' && <Lozenge tone="discovery">Agent</Lozenge>}
    </span>
  )
}
