import { Sparkles } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar'

interface AgentAvatarProps {
  /** The agent's picture; null shows the agent icon. */
  avatarUrl: string | null
  size?: 'sm' | 'default' | 'lg'
  className?: string
}

/**
 * An agent: its picture when it has one, otherwise the spark icon in the purple "discovery" tone that marks agents
 * everywhere. The icon also shows while the picture loads and when it cannot be loaded. The picture is decorative:
 * the agent's name is always shown next to it or in the label of the control around it.
 */
export function AgentAvatar({ avatarUrl, size = 'default', className }: AgentAvatarProps) {
  return (
    <Avatar size={size} className={className}>
      {avatarUrl !== null && <AvatarImage src={avatarUrl} alt="" />}
      <AvatarFallback className="bg-lozenge-discovery text-lozenge-discovery-foreground">
        <Sparkles className={cn(size === 'sm' ? 'size-3' : size === 'lg' ? 'size-5' : 'size-4')} aria-hidden />
      </AvatarFallback>
    </Avatar>
  )
}
