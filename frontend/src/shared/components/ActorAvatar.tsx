import type { Actor } from '@typings/actor'
import { AgentAvatar } from './AgentAvatar'
import type { AvatarSize } from '@constants/avatarSizes'
import { UserAvatar } from './UserAvatar'

/** The right avatar for an actor: initials for people, the violet ring for agents. */
export function ActorAvatar({
  actor,
  size = 24,
  running,
  className,
}: {
  actor: Actor
  size?: AvatarSize
  running?: boolean
  className?: string
}) {
  return actor.kind === 'agent' ? (
    <AgentAvatar name={actor.name} imageUrl={actor.avatarUrl} size={size} running={running} className={className} />
  ) : (
    <UserAvatar name={actor.name} imageUrl={actor.avatarUrl} size={size} className={className} />
  )
}
