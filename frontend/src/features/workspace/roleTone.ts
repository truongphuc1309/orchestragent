import type { Tone } from '@constants/tones'
import type { Role } from './schemas'

/** Admins stand out in blue, as on canvas page 11; owners and members are neutral. */
export function roleTone(role: Role): Tone {
  return role === 'admin' ? 'info' : 'neutral'
}
