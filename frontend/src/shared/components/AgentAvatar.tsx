import { Bot } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/shared/lib/utils'
import type { AvatarSize } from '@constants/avatarSizes'

/**
 * An agent: always the violet ring of the discovery tone, its picture or a robot. `running` adds the pulsing dot;
 * `badge` (one letter, for example the provider's initial) sits at the bottom right of large avatars.
 */
export function AgentAvatar({
  name,
  imageUrl,
  size = 24,
  running = false,
  badge,
  className,
}: {
  name: string
  imageUrl?: string | null
  size?: AvatarSize
  running?: boolean
  badge?: string
  className?: string
}) {
  const [broken, setBroken] = useState(false)
  const showImage = Boolean(imageUrl) && !broken
  const label = running ? `${name} (agent, running)` : `${name} (agent)`
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-slot="agent-avatar"
      style={{ width: size, height: size }}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full border-2 border-agent bg-discovery-subtle align-middle text-discovery',
        className,
      )}
    >
      {showImage ? (
        <img
          src={imageUrl ?? undefined}
          alt=""
          className="size-full rounded-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <Bot aria-hidden="true" style={{ width: Math.round(size * 0.54), height: Math.round(size * 0.54) }} />
      )}
      {running && (
        <span
          aria-hidden="true"
          data-slot="agent-running"
          className="absolute -right-[3px] -bottom-[3px] size-2.5 animate-agent-pulse rounded-full border-2 border-card bg-agent motion-reduce:animate-none"
        />
      )}
      {badge && (
        <span
          aria-hidden="true"
          className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full border-2 border-background bg-agent text-[9px] font-bold text-background"
        >
          {badge.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  )
}
