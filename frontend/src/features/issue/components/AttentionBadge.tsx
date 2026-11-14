import { Badge } from '@/shared/ui/badge'
import type { Attention } from '../schemas'

/**
 * What waits for a person on an issue although its status says nothing about it: an agent finished and its work
 * awaits review (the agents' purple), or the agent's run failed. Shows nothing for an issue that needs no one.
 */
export function AttentionBadge({ attention }: { attention: Attention | null }) {
  if (attention === null) {
    return null
  }
  return attention === 'review' ? (
    <Badge variant="discovery">Awaiting review</Badge>
  ) : (
    <Badge variant="danger">Agent failed</Badge>
  )
}
