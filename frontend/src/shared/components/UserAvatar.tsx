import { useState } from 'react'
import { colorSlot, initials } from '@/shared/lib/avatar'
import { cn } from '@/shared/lib/utils'
import type { AvatarSize } from '@constants/avatarSizes'

const COLORS = ['bg-avatar-1', 'bg-avatar-2', 'bg-avatar-3', 'bg-avatar-4'] as const

/** A person: their picture, or their initials on one of four colours (chosen from the name). */
export function UserAvatar({
  name,
  imageUrl,
  size = 24,
  className,
}: {
  name: string
  imageUrl?: string | null
  size?: AvatarSize
  className?: string
}) {
  // The address that failed, not just "failed": the next picture gets its own try.
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const showImage = Boolean(imageUrl) && imageUrl !== brokenUrl
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      data-slot="user-avatar"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full align-middle leading-none font-semibold text-avatar-foreground select-none',
        !showImage && COLORS[colorSlot(name)],
        className,
      )}
    >
      {showImage ? (
        <img src={imageUrl ?? undefined} alt="" className="size-full object-cover" onError={() => setBrokenUrl(imageUrl ?? null)} />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  )
}
