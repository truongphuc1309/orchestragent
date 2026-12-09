import { cn } from '@/shared/lib/utils'
import type { Actor } from '@typings/actor'
import { ActorAvatar } from './ActorAvatar'

/** Compact 24 px chip with a 16 px avatar, for filters and pickers. Agents get the discovery tone. */
export function ActorChip({ actor, className }: { actor: Actor; className?: string }) {
  return (
    <span
      data-kind={actor.kind}
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-sm px-2 whitespace-nowrap',
        actor.kind === 'agent' ? 'bg-discovery-subtle font-semibold text-discovery' : 'bg-secondary',
        className,
      )}
    >
      <ActorAvatar actor={actor} size={16} />
      {actor.name}
    </span>
  )
}
