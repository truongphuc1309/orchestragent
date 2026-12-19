/** The nine tones of the design. `discovery` is reserved for agents; orange, teal and pink are for custom statuses. */
export const TONES = ['neutral', 'info', 'success', 'warning', 'danger', 'discovery', 'orange', 'teal', 'pink'] as const
export type Tone = (typeof TONES)[number]
