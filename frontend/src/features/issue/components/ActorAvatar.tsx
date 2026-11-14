import { AgentAvatar } from '@/shared/components/AgentAvatar'
import { UserAvatar } from '@/shared/components/UserAvatar'
import { Avatar, AvatarFallback } from '@/shared/ui/avatar'
import type { Actor } from '../schemas'

/**
 * A member shows their picture, or their initials without one; an agent shows its picture, or the purple
 * "discovery" tone with a spark without one; the system shows an S.
 */
export function ActorAvatar({ actor, size = 'sm' }: { actor: Actor; size?: 'sm' | 'default' }) {
  if (actor.type === 'agent') {
    return <AgentAvatar avatarUrl={actor.avatarUrl} size={size} />
  }
  if (actor.type === 'system') {
    return (
      <Avatar size={size}>
        <AvatarFallback>S</AvatarFallback>
      </Avatar>
    )
  }
  return <UserAvatar name={actor.name} avatarUrl={actor.avatarUrl} size={size} />
}
