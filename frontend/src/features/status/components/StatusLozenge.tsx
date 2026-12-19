import { Lozenge } from '@/shared/components/Lozenge'
import { toneOf } from '../palette'
import type { Status } from '../schemas'

/** A status as a small label in its colour. */
export function StatusLozenge({ status }: { status: Pick<Status, 'name' | 'color'> }) {
  return <Lozenge tone={toneOf(status.color)}>{status.name}</Lozenge>
}
