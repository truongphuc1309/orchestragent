import type { Tone } from '@constants/tones'
import type { StatusCategory, StatusColor } from './schemas'

/** The nine colours in the order of the picker: the name people read and the tone that draws it. */
export const COLORS: readonly { color: StatusColor; label: string; tone: Tone }[] = [
  { color: 'grey', label: 'Grey', tone: 'neutral' },
  { color: 'blue', label: 'Blue', tone: 'info' },
  { color: 'green', label: 'Green', tone: 'success' },
  { color: 'yellow', label: 'Yellow', tone: 'warning' },
  { color: 'red', label: 'Red', tone: 'danger' },
  { color: 'purple', label: 'Purple', tone: 'discovery' },
  { color: 'orange', label: 'Orange', tone: 'orange' },
  { color: 'teal', label: 'Teal', tone: 'teal' },
  { color: 'pink', label: 'Pink', tone: 'pink' },
]

export function toneOf(color: StatusColor): Tone {
  return COLORS.find((entry) => entry.color === color)?.tone ?? 'neutral'
}

/** The categories in the order of the board. */
export const CATEGORIES: readonly { category: StatusCategory; label: string }[] = [
  { category: 'todo', label: 'To do' },
  { category: 'in_progress', label: 'In progress' },
  { category: 'done', label: 'Done' },
]

/** Backend `StatusName`. */
export const NAME_MAX_LENGTH = 30
