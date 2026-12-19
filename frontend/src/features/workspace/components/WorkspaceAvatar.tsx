import { useState } from 'react'
import { cn } from '@/shared/lib/utils'

const SIZES = { 20: 'size-5 text-2xs', 24: 'size-6 text-xs', 32: 'size-8 text-sm', 48: 'size-12 text-lg', 80: 'size-20 text-3xl' } as const

/**
 * A workspace: its picture, or the first letter of its name on the primary colour (`muted`: on the neutral colour,
 * for the workspaces that are not open in the switcher). Square with small corners, unlike people.
 */
export function WorkspaceAvatar({
  name,
  imageUrl,
  size = 24,
  muted = false,
  className,
}: {
  name: string
  imageUrl: string | null
  size?: keyof typeof SIZES
  muted?: boolean
  className?: string
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const showImage = imageUrl !== null && imageUrl !== brokenUrl
  const letter = Array.from(name.trim())[0]?.toUpperCase() ?? '?'
  return (
    <span
      aria-hidden="true"
      data-slot="workspace-avatar"
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-sm leading-none font-semibold select-none',
        SIZES[size],
        !showImage && (muted ? 'bg-secondary text-foreground' : 'bg-primary text-primary-foreground'),
        className,
      )}
    >
      {showImage ? (
        <img src={imageUrl} alt="" className="size-full object-cover" onError={() => setBrokenUrl(imageUrl)} />
      ) : (
        letter
      )}
    </span>
  )
}
