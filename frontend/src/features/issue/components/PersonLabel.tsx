import { UserAvatar } from '@/shared/components/UserAvatar'
import type { AvatarSize } from '@constants/avatarSizes'

/** A person's picture and name; the picture says nothing more to a screen reader. */
export function PersonLabel({
  person,
  size = 20,
}: {
  person: { name: string; avatarUrl: string | null }
  size?: AvatarSize
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden="true" className="flex shrink-0">
        <UserAvatar name={person.name} imageUrl={person.avatarUrl} size={size} />
      </span>
      <span className="truncate">{person.name}</span>
    </span>
  )
}
